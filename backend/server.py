from fastapi import FastAPI, APIRouter, WebSocket, WebSocketDisconnect, HTTPException, File, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
import json
import uuid
from pathlib import Path
from pydantic import BaseModel, Field
from typing import List, Optional, Dict, Any
from datetime import datetime, timezone
import asyncio
from emergentintegrations.llm.chat import LlmChat, UserMessage
import chromadb
from chromadb.config import Settings
import qrcode
from io import BytesIO
import base64
import websockets
from websockets.exceptions import ConnectionClosed, WebSocketException

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# ChromaDB setup for vector memory
chroma_client = chromadb.Client(Settings(
    chroma_db_impl="duckdb+parquet",
    persist_directory=str(ROOT_DIR / "chroma_db")
))

try:
    memory_collection = chroma_client.create_collection("whatsapp_memory")
except:
    memory_collection = chroma_client.get_collection("whatsapp_memory")

# Create the main app without a prefix
app = FastAPI(title="WhatsApp Bot with AI", version="1.0.0")

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Global variables for WhatsApp connection
whatsapp_connections = {}
active_ws_connections = []

# Models
class BotConfiguration(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    personality: str
    greeting_message: str
    sales_approach: str
    response_style: str
    follow_up_delay: int = 24  # hours
    escalation_keywords: List[str] = []
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BotConfigurationCreate(BaseModel):
    name: str
    personality: str
    greeting_message: str
    sales_approach: str
    response_style: str
    follow_up_delay: int = 24
    escalation_keywords: List[str] = []

class ConversationMessage(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bot_config_id: str
    phone_number: str
    contact_name: Optional[str] = None
    message_content: str
    message_type: str = "text"  # text, image, audio, etc
    is_from_bot: bool
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    lead_stage: str = "curiosity"  # curiosity, interest, objection, ready_to_close
    extracted_data: Dict[str, Any] = {}

class ConversationMessageCreate(BaseModel):
    bot_config_id: str
    phone_number: str
    contact_name: Optional[str] = None
    message_content: str
    message_type: str = "text"
    is_from_bot: bool
    lead_stage: str = "curiosity"
    extracted_data: Dict[str, Any] = {}

class Lead(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bot_config_id: str
    phone_number: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    interest_product: Optional[str] = None
    current_stage: str = "curiosity"
    last_interaction: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    follow_up_scheduled: Optional[datetime] = None
    notes: str = ""
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class LeadCreate(BaseModel):
    bot_config_id: str
    phone_number: str
    contact_name: Optional[str] = None
    email: Optional[str] = None
    interest_product: Optional[str] = None
    current_stage: str = "curiosity"
    notes: str = ""

class WhatsAppStatus(BaseModel):
    connected: bool
    qr_code: Optional[str] = None
    session_id: Optional[str] = None
    phone_number: Optional[str] = None

class ResponseCorrection(BaseModel):
    original_message: str
    corrected_message: str
    context: str
    correction_reason: str

# Helper functions
def prepare_for_mongo(data):
    """Convert datetime objects to ISO strings for MongoDB storage"""
    if isinstance(data, dict):
        for key, value in data.items():
            if isinstance(value, datetime):
                data[key] = value.isoformat()
            elif isinstance(value, dict):
                data[key] = prepare_for_mongo(value)
            elif isinstance(value, list):
                data[key] = [prepare_for_mongo(item) if isinstance(item, dict) else item for item in value]
    return data

def parse_from_mongo(item):
    """Convert ISO strings back to datetime objects"""
    if isinstance(item, dict):
        for key, value in item.items():
            if key.endswith('_at') or key.endswith('_time') or key == 'timestamp':
                if isinstance(value, str):
                    try:
                        item[key] = datetime.fromisoformat(value.replace('Z', '+00:00'))
                    except:
                        pass
            elif isinstance(value, dict):
                item[key] = parse_from_mongo(value)
            elif isinstance(value, list):
                item[key] = [parse_from_mongo(i) if isinstance(i, dict) else i for i in value]
    return item

async def get_ai_response(message: str, bot_config: BotConfiguration, conversation_history: List[ConversationMessage]) -> str:
    """Generate AI response using Emergent LLM"""
    try:
        # Create system message based on bot configuration
        system_message = f"""
Você é um bot de vendas para WhatsApp com a seguinte personalidade: {bot_config.personality}

Seu estilo de resposta: {bot_config.response_style}
Sua abordagem de vendas: {bot_config.sales_approach}

Diretrizes importantes:
1. Seja sempre simpático e persuasivo
2. Use gatilhos de vendas como escassez, prova social e autoridade
3. Identifique a intenção do lead: curiosidade, interesse, objeção ou pronto para fechar
4. Extraia informações importantes: nome, telefone, e-mail, produto de interesse
5. Use emojis de forma natural
6. Mantenha respostas concisas e objetivas
7. Se não souber responder algo específico, escale para um humano

Histórico da conversa recente:
{chr(10).join([f"{'Bot' if msg.is_from_bot else 'Cliente'}: {msg.message_content}" for msg in conversation_history[-5:]])}

Responda como o bot de vendas configurado.
"""
        
        # Initialize LLM chat
        chat = LlmChat(
            api_key=os.environ.get('EMERGENT_LLM_KEY'),
            session_id=f"whatsapp_{bot_config.id}",
            system_message=system_message
        ).with_model("openai", "gpt-4o-mini")

        # Create user message
        user_message = UserMessage(text=message)
        
        # Get response
        response = await chat.send_message(user_message)
        return response

    except Exception as e:
        logging.error(f"Error getting AI response: {e}")
        return "Desculpe, estou com dificuldades técnicas no momento. Um atendente humano entrará em contato em breve. 😊"

async def extract_lead_data(message: str, existing_data: Dict[str, Any]) -> Dict[str, Any]:
    """Extract lead information from message using AI"""
    try:
        system_message = """
Você é um extrator de dados de leads. Analise a mensagem e extraia informações importantes.
Retorne apenas um JSON com os dados encontrados:
{
    "name": "nome se encontrado",
    "phone": "telefone se encontrado", 
    "email": "email se encontrado",
    "product_interest": "produto de interesse se mencionado",
    "stage": "curiosity|interest|objection|ready_to_close"
}
Se não encontrar algum dado, não inclua a chave no JSON.
"""

        chat = LlmChat(
            api_key=os.environ.get('EMERGENT_LLM_KEY'),
            session_id=f"extractor_{uuid.uuid4()}",
            system_message=system_message
        ).with_model("openai", "gpt-4o-mini")

        user_message = UserMessage(text=f"Mensagem: {message}\nDados existentes: {json.dumps(existing_data)}")
        response = await chat.send_message(user_message)
        
        try:
            extracted = json.loads(response)
            # Merge with existing data
            result = {**existing_data, **extracted}
            return result
        except:
            return existing_data

    except Exception as e:
        logging.error(f"Error extracting lead data: {e}")
        return existing_data

async def save_to_memory(message: str, response: str, context: str):
    """Save conversation to vector memory"""
    try:
        conversation_id = str(uuid.uuid4())
        memory_collection.add(
            documents=[f"Mensagem: {message}\nResposta: {response}\nContexto: {context}"],
            metadatas=[{"type": "conversation", "timestamp": datetime.now(timezone.utc).isoformat()}],
            ids=[conversation_id]
        )
    except Exception as e:
        logging.error(f"Error saving to memory: {e}")

async def get_memory_context(message: str, limit: int = 3) -> str:
    """Get relevant context from memory"""
    try:
        results = memory_collection.query(
            query_texts=[message],
            n_results=limit
        )
        
        if results['documents']:
            return "\n\n".join(results['documents'][0])
        return ""
    except Exception as e:
        logging.error(f"Error getting memory context: {e}")
        return ""

# API Routes
@api_router.get("/")
async def root():
    return {"message": "WhatsApp Bot with AI - Ready to serve!"}

# Bot Configuration Routes
@api_router.post("/bot-config", response_model=BotConfiguration)
async def create_bot_config(config: BotConfigurationCreate):
    config_dict = config.dict()
    config_obj = BotConfiguration(**config_dict)
    config_data = prepare_for_mongo(config_obj.dict())
    await db.bot_configurations.insert_one(config_data)
    return config_obj

@api_router.get("/bot-config", response_model=List[BotConfiguration])
async def get_bot_configs():
    configs = await db.bot_configurations.find().to_list(1000)
    return [BotConfiguration(**parse_from_mongo(config)) for config in configs]

@api_router.get("/bot-config/{config_id}", response_model=BotConfiguration)
async def get_bot_config(config_id: str):
    config = await db.bot_configurations.find_one({"id": config_id})
    if not config:
        raise HTTPException(status_code=404, detail="Bot configuration not found")
    return BotConfiguration(**parse_from_mongo(config))

@api_router.put("/bot-config/{config_id}", response_model=BotConfiguration)
async def update_bot_config(config_id: str, config: BotConfigurationCreate):
    existing = await db.bot_configurations.find_one({"id": config_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Bot configuration not found")
    
    config_data = prepare_for_mongo(config.dict())
    config_data["id"] = config_id
    config_data["created_at"] = existing["created_at"]
    
    await db.bot_configurations.replace_one({"id": config_id}, config_data)
    return BotConfiguration(**parse_from_mongo(config_data))

# Conversation Routes
@api_router.post("/conversations", response_model=ConversationMessage)
async def create_message(message: ConversationMessageCreate):
    message_dict = message.dict()
    message_obj = ConversationMessage(**message_dict)
    message_data = prepare_for_mongo(message_obj.dict())
    await db.conversations.insert_one(message_data)
    
    # If it's not from bot, generate AI response
    if not message.is_from_bot:
        try:
            # Get bot configuration
            bot_config = await db.bot_configurations.find_one({"id": message.bot_config_id})
            if bot_config:
                bot_config_obj = BotConfiguration(**parse_from_mongo(bot_config))
                
                # Get conversation history
                history = await db.conversations.find(
                    {"phone_number": message.phone_number, "bot_config_id": message.bot_config_id}
                ).sort("timestamp", -1).limit(10).to_list(10)
                history_objects = [ConversationMessage(**parse_from_mongo(msg)) for msg in history]
                
                # Get AI response
                ai_response = await get_ai_response(message.message_content, bot_config_obj, history_objects)
                
                # Extract lead data
                existing_lead = await db.leads.find_one({"phone_number": message.phone_number, "bot_config_id": message.bot_config_id})
                existing_data = existing_lead.get("extracted_data", {}) if existing_lead else {}
                extracted_data = await extract_lead_data(message.message_content, existing_data)
                
                # Save AI response
                ai_message = ConversationMessage(
                    bot_config_id=message.bot_config_id,
                    phone_number=message.phone_number,
                    contact_name=message.contact_name,
                    message_content=ai_response,
                    is_from_bot=True,
                    extracted_data=extracted_data
                )
                ai_message_data = prepare_for_mongo(ai_message.dict())
                await db.conversations.insert_one(ai_message_data)
                
                # Update or create lead
                if existing_lead:
                    await db.leads.update_one(
                        {"phone_number": message.phone_number, "bot_config_id": message.bot_config_id},
                        {"$set": {
                            "last_interaction": datetime.now(timezone.utc).isoformat(),
                            "extracted_data": extracted_data
                        }}
                    )
                else:
                    lead = Lead(
                        bot_config_id=message.bot_config_id,
                        phone_number=message.phone_number,
                        contact_name=message.contact_name
                    )
                    lead_data = prepare_for_mongo(lead.dict())
                    lead_data["extracted_data"] = extracted_data
                    await db.leads.insert_one(lead_data)
                
                # Save to memory
                await save_to_memory(message.message_content, ai_response, f"Lead: {message.phone_number}")
                
                # Notify WebSocket clients
                for ws in active_ws_connections:
                    try:
                        await ws.send_text(json.dumps({
                            "type": "new_message",
                            "data": {
                                "phone_number": message.phone_number,
                                "message": ai_response,
                                "is_from_bot": True,
                                "timestamp": datetime.now(timezone.utc).isoformat()
                            }
                        }))
                    except:
                        pass
        
        except Exception as e:
            logging.error(f"Error processing message: {e}")
    
    return message_obj

@api_router.get("/conversations/{phone_number}")
async def get_conversations(phone_number: str, bot_config_id: Optional[str] = None):
    filter_query = {"phone_number": phone_number}
    if bot_config_id:
        filter_query["bot_config_id"] = bot_config_id
    
    conversations = await db.conversations.find(filter_query).sort("timestamp", 1).to_list(1000)
    return [ConversationMessage(**parse_from_mongo(msg)) for msg in conversations]

# Lead Routes
@api_router.get("/leads", response_model=List[Lead])
async def get_leads(bot_config_id: Optional[str] = None):
    filter_query = {}
    if bot_config_id:
        filter_query["bot_config_id"] = bot_config_id
    
    leads = await db.leads.find(filter_query).sort("last_interaction", -1).to_list(1000)
    return [Lead(**parse_from_mongo(lead)) for lead in leads]

@api_router.get("/leads/{phone_number}")
async def get_lead(phone_number: str, bot_config_id: str):
    lead = await db.leads.find_one({"phone_number": phone_number, "bot_config_id": bot_config_id})
    if not lead:
        raise HTTPException(status_code=404, detail="Lead not found")
    return Lead(**parse_from_mongo(lead))

@api_router.put("/leads/{phone_number}")
async def update_lead(phone_number: str, bot_config_id: str, lead_data: dict):
    existing = await db.leads.find_one({"phone_number": phone_number, "bot_config_id": bot_config_id})
    if not existing:
        raise HTTPException(status_code=404, detail="Lead not found")
    
    update_data = prepare_for_mongo(lead_data)
    await db.leads.update_one(
        {"phone_number": phone_number, "bot_config_id": bot_config_id},
        {"$set": update_data}
    )
    return {"message": "Lead updated successfully"}

# WhatsApp Status Route
@api_router.get("/whatsapp/status")
async def get_whatsapp_status():
    # This is a mock implementation - in a real scenario you'd connect to actual WhatsApp
    return WhatsAppStatus(
        connected=False,
        qr_code=None,
        session_id=None,
        phone_number=None
    )

@api_router.post("/whatsapp/connect")
async def connect_whatsapp():
    """Simulate WhatsApp connection and QR code generation"""
    try:
        # Generate a mock QR code for demonstration
        qr = qrcode.QRCode(version=1, box_size=10, border=5)
        qr.add_data("https://web.whatsapp.com/mock-session-123")
        qr.make(fit=True)
        
        # Create QR code image
        img = qr.make_image(fill_color="black", back_color="white")
        
        # Convert to base64
        buffered = BytesIO()
        img.save(buffered, format="PNG")
        img_str = base64.b64encode(buffered.getvalue()).decode()
        
        return {
            "status": "connecting",
            "qr_code": f"data:image/png;base64,{img_str}",
            "session_id": "mock-session-123",
            "message": "Escaneie o QR Code com seu WhatsApp para conectar"
        }
    except Exception as e:
        logging.error(f"Error connecting WhatsApp: {e}")
        raise HTTPException(status_code=500, detail="Erro ao conectar com WhatsApp")

# Response correction for training
@api_router.post("/corrections")
async def save_correction(correction: ResponseCorrection):
    """Save manual corrections to improve AI responses"""
    correction_data = prepare_for_mongo(correction.dict())
    correction_data["id"] = str(uuid.uuid4())
    correction_data["created_at"] = datetime.now(timezone.utc).isoformat()
    
    await db.corrections.insert_one(correction_data)
    
    # Save to memory for learning
    await save_to_memory(
        correction.original_message,
        correction.corrected_message,
        f"Correção: {correction.correction_reason}"
    )
    
    return {"message": "Correção salva com sucesso"}

@api_router.get("/corrections")
async def get_corrections():
    corrections = await db.corrections.find().sort("created_at", -1).to_list(100)
    return [parse_from_mongo(correction) for correction in corrections]

# WebSocket for real-time updates
@app.websocket("/ws")
async def websocket_endpoint(websocket: WebSocket):
    await websocket.accept()
    active_ws_connections.append(websocket)
    
    try:
        while True:
            # Keep connection alive
            data = await websocket.receive_text()
            # Echo back or process real-time commands
            await websocket.send_text(json.dumps({"type": "pong", "message": "Connection alive"}))
    except WebSocketDisconnect:
        active_ws_connections.remove(websocket)

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()