import React, { useState, useEffect } from 'react';
import './App.css';
import { BrowserRouter, Routes, Route, Link, useNavigate } from 'react-router-dom';
import axios from 'axios';
import { Button } from './components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from './components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './components/ui/tabs';
import { Input } from './components/ui/input';
import { Textarea } from './components/ui/textarea';
import { Badge } from './components/ui/badge';
import { Alert, AlertDescription } from './components/ui/alert';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from './components/ui/dialog';
import { Separator } from './components/ui/separator';
import { ScrollArea } from './components/ui/scroll-area';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from './components/ui/select';
import { toast } from './hooks/use-toast';
import { Toaster } from './components/ui/toaster';
import QRCode from 'react-qr-code';

const BACKEND_URL = process.env.REACT_APP_BACKEND_URL;
const API = `${BACKEND_URL}/api`;

// Dashboard Principal
const Dashboard = () => {
  const [botConfigs, setBotConfigs] = useState([]);
  const [leads, setLeads] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [whatsappStatus, setWhatsappStatus] = useState({ connected: false });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 5000); // Atualiza a cada 5 segundos
    return () => clearInterval(interval);
  }, []);

  const fetchDashboardData = async () => {
    try {
      const [configsRes, leadsRes, statusRes] = await Promise.all([
        axios.get(`${API}/bot-config`),
        axios.get(`${API}/leads`),
        axios.get(`${API}/whatsapp/status`)
      ]);

      setBotConfigs(configsRes.data);
      setLeads(leadsRes.data);
      setWhatsappStatus(statusRes.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao carregar dados:', error);
      setLoading(false);
      toast({
        title: "Erro",
        description: "Não foi possível carregar os dados do dashboard",
        variant: "destructive"
      });
    }
  };

  const connectWhatsApp = async () => {
    try {
      const response = await axios.post(`${API}/whatsapp/connect`);
      setWhatsappStatus(response.data);
      toast({
        title: "Conectando WhatsApp",
        description: "Escaneie o QR Code para conectar"
      });
    } catch (error) {
      toast({
        title: "Erro",
        description: "Não foi possível conectar ao WhatsApp",
        variant: "destructive"
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600 mx-auto mb-4"></div>
          <p className="text-emerald-700 font-medium">Carregando...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50">
      <div className="container mx-auto p-6 space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-4xl font-bold text-emerald-900 mb-2">
              🤖 WhatsApp Bot IA
            </h1>
            <p className="text-emerald-700 text-lg">
              Bot inteligente e adaptável para vendas no WhatsApp
            </p>
          </div>
          
          <div className="flex gap-3">
            <Link to="/config">
              <Button data-testid="config-bot-btn" className="bg-emerald-600 hover:bg-emerald-700">
                ⚙️ Configurar Bot
              </Button>
            </Link>
            <Link to="/conversations">
              <Button data-testid="view-conversations-btn" variant="outline" className="border-emerald-300">
                💬 Conversas
              </Button>
            </Link>
          </div>
        </div>

        {/* Status Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700">
                Status WhatsApp
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${whatsappStatus.connected ? 'bg-green-500' : 'bg-red-500'}`}></div>
                <span className="text-sm">
                  {whatsappStatus.connected ? 'Conectado' : 'Desconectado'}
                </span>
              </div>
              {!whatsappStatus.connected && (
                <Button 
                  data-testid="connect-whatsapp-btn"
                  onClick={connectWhatsApp} 
                  size="sm" 
                  className="mt-3 bg-green-600 hover:bg-green-700"
                >
                  📱 Conectar
                </Button>
              )}
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700">
                Bots Configurados
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-900">{botConfigs.length}</div>
              <p className="text-xs text-emerald-600">bots ativos</p>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700">
                Leads Ativos
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-900">{leads.length}</div>
              <p className="text-xs text-emerald-600">potenciais clientes</p>
            </CardContent>
          </Card>

          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-medium text-emerald-700">
                Conversas Hoje
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-bold text-emerald-900">{conversations.length}</div>
              <p className="text-xs text-emerald-600">mensagens trocadas</p>
            </CardContent>
          </Card>
        </div>

        {/* QR Code para conexão WhatsApp */}
        {whatsappStatus.qr_code && !whatsappStatus.connected && (
          <Card className="bg-white/90 backdrop-blur-sm border-emerald-300">
            <CardHeader>
              <CardTitle className="text-emerald-900">📱 Conectar WhatsApp</CardTitle>
              <CardDescription>
                Escaneie este QR Code com o WhatsApp do seu celular
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center">
              <div className="p-4 bg-white rounded-lg shadow-sm">
                <QRCode value={whatsappStatus.qr_code} size={200} />
              </div>
            </CardContent>
          </Card>
        )}

        {/* Leads Recentes */}
        {leads.length > 0 && (
          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader>
              <CardTitle className="text-emerald-900">👥 Leads Recentes</CardTitle>
              <CardDescription>Últimos potenciais clientes</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {leads.slice(0, 5).map((lead) => (
                  <div key={lead.id} className="flex items-center justify-between p-3 bg-emerald-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 bg-emerald-200 rounded-full flex items-center justify-center">
                        <span className="text-emerald-700 font-medium">
                          {lead.contact_name ? lead.contact_name.charAt(0) : '?'}
                        </span>
                      </div>
                      <div>
                        <p className="font-medium text-emerald-900">
                          {lead.contact_name || lead.phone_number}
                        </p>
                        <p className="text-sm text-emerald-600">{lead.phone_number}</p>
                      </div>
                    </div>
                    <Badge variant="outline" className="border-emerald-300 text-emerald-700">
                      {lead.current_stage}
                    </Badge>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Configurações dos Bots */}
        {botConfigs.length > 0 && (
          <Card className="bg-white/80 backdrop-blur-sm border-emerald-200">
            <CardHeader>
              <CardTitle className="text-emerald-900">🤖 Seus Bots</CardTitle>
              <CardDescription>Bots configurados e suas personalidades</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {botConfigs.map((bot) => (
                  <div key={bot.id} className="p-4 bg-emerald-50 rounded-lg border border-emerald-200">
                    <h3 className="font-semibold text-emerald-900 mb-2">{bot.name}</h3>
                    <p className="text-sm text-emerald-700 mb-3">{bot.personality}</p>
                    <p className="text-xs text-emerald-600">
                      Estilo: {bot.response_style}
                    </p>
                    <Link to={`/config?edit=${bot.id}`}>
                      <Button size="sm" variant="outline" className="mt-3 border-emerald-300 text-emerald-700">
                        ✏️ Editar
                      </Button>
                    </Link>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
};

// Configuração do Bot
const BotConfiguration = () => {
  const [configs, setConfigs] = useState([]);
  const [formData, setFormData] = useState({
    name: '',
    personality: '',
    greeting_message: '',
    sales_approach: '',
    response_style: '',
    follow_up_delay: 24,
    escalation_keywords: []
  });
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  useEffect(() => {
    fetchConfigs();
    // Verificar se estamos editando um bot específico
    const urlParams = new URLSearchParams(window.location.search);
    const editId = urlParams.get('edit');
    if (editId) {
      loadBotForEdit(editId);
    }
  }, []);

  const fetchConfigs = async () => {
    try {
      const response = await axios.get(`${API}/bot-config`);
      setConfigs(response.data);
    } catch (error) {
      console.error('Erro ao buscar configurações:', error);
    }
  };

  const loadBotForEdit = async (id) => {
    try {
      const response = await axios.get(`${API}/bot-config/${id}`);
      setFormData(response.data);
      setEditingId(id);
    } catch (error) {
      console.error('Erro ao carregar bot para edição:', error);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (editingId) {
        await axios.put(`${API}/bot-config/${editingId}`, formData);
        toast({
          title: "Bot Atualizado",
          description: "Configuração salva com sucesso!"
        });
      } else {
        await axios.post(`${API}/bot-config`, formData);
        toast({
          title: "Bot Criado",
          description: "Novo bot configurado com sucesso!"
        });
      }

      // Reset form
      setFormData({
        name: '',
        personality: '',
        greeting_message: '',
        sales_approach: '',
        response_style: '',
        follow_up_delay: 24,
        escalation_keywords: []
      });
      setEditingId(null);
      fetchConfigs();
    } catch (error) {
      console.error('Erro ao salvar configuração:', error);
      toast({
        title: "Erro",
        description: "Não foi possível salvar a configuração",
        variant: "destructive"
      });
    }
    setLoading(false);
  };

  const presetPersonalities = [
    {
      name: "Vendedor Persuasivo",
      personality: "Sou um vendedor experiente e persuasivo, uso gatilhos de vendas como escassez e urgência para converter leads",
      greeting: "Olá! 👋 Que bom ter você aqui! Tenho uma oferta especial que pode interessar muito...",
      approach: "Uso escassez, urgência e prova social para criar desejo",
      style: "Direto, persuasivo e focado em resultados"
    },
    {
      name: "Consultor Amigável",
      personality: "Sou um consultor amigável que prioriza relacionamento, ouço as necessidades do cliente antes de vender",
      greeting: "Oi! 😊 Como posso te ajudar hoje? Estou aqui para encontrar a melhor solução para você!",
      approach: "Foco em entender necessidades e construir relacionamento",
      style: "Amigável, consultivo e focado no cliente"
    },
    {
      name: "Especialista Técnico",
      personality: "Sou especialista no produto, uso conhecimento técnico e autoridade para convencer",
      greeting: "Olá! Sou especialista em nossos produtos. Posso esclarecer qualquer dúvida técnica que tiver! 🎯",
      approach: "Uso autoridade técnica e conhecimento especializado",
      style: "Profissional, técnico e confiável"
    }
  ];

  const applyPreset = (preset) => {
    setFormData({
      ...formData,
      name: preset.name,
      personality: preset.personality,
      greeting_message: preset.greeting,
      sales_approach: preset.approach,
      response_style: preset.style
    });
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 p-6">
      <div className="max-w-4xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-emerald-900">
              ⚙️ Configuração do Bot
            </h1>
            <p className="text-emerald-700">
              Configure a personalidade e comportamento do seu bot
            </p>
          </div>
          <Link to="/">
            <Button data-testid="back-dashboard-btn" variant="outline" className="border-emerald-300">
              ← Voltar ao Dashboard
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Formulário de Configuração */}
          <Card className="bg-white/90 backdrop-blur-sm border-emerald-200">
            <CardHeader>
              <CardTitle className="text-emerald-900">
                {editingId ? '✏️ Editar Bot' : '🆕 Novo Bot'}
              </CardTitle>
              <CardDescription>
                Defina como seu bot deve se comportar e responder
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="text-sm font-medium text-emerald-700">Nome do Bot</label>
                  <Input
                    data-testid="bot-name-input"
                    placeholder="Ex: Bot Vendas Premium"
                    value={formData.name}
                    onChange={(e) => setFormData({...formData, name: e.target.value})}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-emerald-700">Personalidade</label>
                  <Textarea
                    data-testid="bot-personality-input"
                    placeholder="Descreva como o bot deve se comportar..."
                    value={formData.personality}
                    onChange={(e) => setFormData({...formData, personality: e.target.value})}
                    rows={3}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-emerald-700">Mensagem de Saudação</label>
                  <Textarea
                    data-testid="bot-greeting-input"
                    placeholder="Primeira mensagem que o bot envia..."
                    value={formData.greeting_message}
                    onChange={(e) => setFormData({...formData, greeting_message: e.target.value})}
                    rows={2}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-emerald-700">Abordagem de Vendas</label>
                  <Textarea
                    data-testid="bot-sales-approach-input"
                    placeholder="Como o bot deve abordar vendas..."
                    value={formData.sales_approach}
                    onChange={(e) => setFormData({...formData, sales_approach: e.target.value})}
                    rows={2}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-emerald-700">Estilo de Resposta</label>
                  <Input
                    data-testid="bot-response-style-input"
                    placeholder="Ex: Amigável e persuasivo"
                    value={formData.response_style}
                    onChange={(e) => setFormData({...formData, response_style: e.target.value})}
                    required
                  />
                </div>

                <div>
                  <label className="text-sm font-medium text-emerald-700">Delay Follow-up (horas)</label>
                  <Input
                    data-testid="bot-followup-delay-input"
                    type="number"
                    placeholder="24"
                    value={formData.follow_up_delay}
                    onChange={(e) => setFormData({...formData, follow_up_delay: parseInt(e.target.value)})}
                  />
                </div>

                <div className="flex gap-2">
                  <Button 
                    data-testid="save-bot-config-btn"
                    type="submit" 
                    disabled={loading}
                    className="bg-emerald-600 hover:bg-emerald-700"
                  >
                    {loading ? '⏳ Salvando...' : (editingId ? '💾 Atualizar' : '💾 Criar Bot')}
                  </Button>
                  
                  {editingId && (
                    <Button 
                      type="button" 
                      variant="outline" 
                      onClick={() => {
                        setEditingId(null);
                        setFormData({
                          name: '',
                          personality: '',
                          greeting_message: '',
                          sales_approach: '',
                          response_style: '',
                          follow_up_delay: 24,
                          escalation_keywords: []
                        });
                      }}
                    >
                      ❌ Cancelar
                    </Button>
                  )}
                </div>
              </form>
            </CardContent>
          </Card>

          {/* Presets e Bots Existentes */}
          <div className="space-y-6">
            {/* Presets de Personalidade */}
            <Card className="bg-white/90 backdrop-blur-sm border-emerald-200">
              <CardHeader>
                <CardTitle className="text-emerald-900">🎭 Personalidades Prontas</CardTitle>
                <CardDescription>
                  Clique para aplicar uma personalidade pré-definida
                </CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-3">
                  {presetPersonalities.map((preset, index) => (
                    <div 
                      key={index}
                      className="p-3 bg-emerald-50 rounded-lg border border-emerald-200 cursor-pointer hover:bg-emerald-100 transition-colors"
                      onClick={() => applyPreset(preset)}
                    >
                      <h4 className="font-medium text-emerald-900">{preset.name}</h4>
                      <p className="text-xs text-emerald-600 mt-1">{preset.style}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            {/* Bots Configurados */}
            {configs.length > 0 && (
              <Card className="bg-white/90 backdrop-blur-sm border-emerald-200">
                <CardHeader>
                  <CardTitle className="text-emerald-900">🤖 Bots Configurados</CardTitle>
                </CardHeader>
                <CardContent>
                  <div className="space-y-3">
                    {configs.map((config) => (
                      <div key={config.id} className="p-3 bg-emerald-50 rounded-lg border border-emerald-200">
                        <div className="flex items-center justify-between">
                          <div>
                            <h4 className="font-medium text-emerald-900">{config.name}</h4>
                            <p className="text-xs text-emerald-600">{config.response_style}</p>
                          </div>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => loadBotForEdit(config.id)}
                            className="border-emerald-300 text-emerald-700"
                          >
                            ✏️ Editar
                          </Button>
                        </div>
                      </div>
                    ))}
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

// Visualização de Conversas
const ConversationsView = () => {
  const [conversations, setConversations] = useState([]);
  const [leads, setLeads] = useState([]);
  const [selectedPhone, setSelectedPhone] = useState('');
  const [messages, setMessages] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchLeads();
  }, []);

  useEffect(() => {
    if (selectedPhone) {
      fetchConversations(selectedPhone);
    }
  }, [selectedPhone]);

  const fetchLeads = async () => {
    try {
      const response = await axios.get(`${API}/leads`);
      setLeads(response.data);
      setLoading(false);
    } catch (error) {
      console.error('Erro ao buscar leads:', error);
      setLoading(false);
    }
  };

  const fetchConversations = async (phone) => {
    try {
      const response = await axios.get(`${API}/conversations/${phone}`);
      setMessages(response.data);
    } catch (error) {
      console.error('Erro ao buscar conversas:', error);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-emerald-600"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-emerald-50 via-teal-50 to-cyan-50 p-6">
      <div className="max-w-6xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-3xl font-bold text-emerald-900">💬 Conversas</h1>
            <p className="text-emerald-700">Acompanhe todas as conversas do bot</p>
          </div>
          <Link to="/">
            <Button data-testid="back-to-dashboard-btn" variant="outline" className="border-emerald-300">
              ← Dashboard
            </Button>
          </Link>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Lista de Leads */}
          <Card className="bg-white/90 backdrop-blur-sm border-emerald-200">
            <CardHeader>
              <CardTitle className="text-emerald-900">👥 Leads</CardTitle>
              <CardDescription>Selecione um lead para ver a conversa</CardDescription>
            </CardHeader>
            <CardContent>
              <div className="space-y-2">
                {leads.map((lead) => (
                  <div
                    key={lead.id}
                    className={`p-3 rounded-lg cursor-pointer transition-colors ${
                      selectedPhone === lead.phone_number
                        ? 'bg-emerald-200 border-emerald-400'
                        : 'bg-emerald-50 border-emerald-200 hover:bg-emerald-100'
                    } border`}
                    onClick={() => setSelectedPhone(lead.phone_number)}
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <p className="font-medium text-emerald-900">
                          {lead.contact_name || 'Sem nome'}
                        </p>
                        <p className="text-sm text-emerald-600">{lead.phone_number}</p>
                      </div>
                      <Badge variant="outline" className="border-emerald-300 text-emerald-700">
                        {lead.current_stage}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Conversa Selecionada */}
          <Card className="lg:col-span-2 bg-white/90 backdrop-blur-sm border-emerald-200">
            <CardHeader>
              <CardTitle className="text-emerald-900">
                {selectedPhone ? `💬 Conversa com ${selectedPhone}` : '💬 Selecione uma conversa'}
              </CardTitle>
            </CardHeader>
            <CardContent>
              {selectedPhone ? (
                <ScrollArea className="h-96">
                  <div className="space-y-4">
                    {messages.map((message, index) => (
                      <div
                        key={index}
                        className={`flex ${message.is_from_bot ? 'justify-start' : 'justify-end'}`}
                      >
                        <div
                          className={`max-w-xs lg:max-w-md px-4 py-2 rounded-2xl ${
                            message.is_from_bot
                              ? 'bg-emerald-100 text-emerald-900'
                              : 'bg-emerald-600 text-white'
                          }`}
                        >
                          <p className="text-sm">{message.message_content}</p>
                          <p className="text-xs mt-1 opacity-70">
                            {new Date(message.timestamp).toLocaleTimeString()}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </ScrollArea>
              ) : (
                <div className="h-96 flex items-center justify-center text-emerald-500">
                  <p>Selecione um lead para ver a conversa</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

// Componente principal da App
function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/config" element={<BotConfiguration />} />
          <Route path="/conversations" element={<ConversationsView />} />
        </Routes>
      </BrowserRouter>
      <Toaster />
    </div>
  );
}

export default App;