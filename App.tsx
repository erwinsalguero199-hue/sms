
import React, { useState, useEffect, useMemo } from 'react';
import { Sidebar } from './components/Sidebar';
import { MessageList } from './components/MessageList';
import { ChatWindow } from './components/ChatWindow';
import { PhoneView } from './components/PhoneView';
import { SettingsView } from './components/SettingsView';
import { NewTextView } from './components/NewTextView';
import { AdminPortal } from './components/AdminPortal';
import { CallInterface } from './components/CallInterface';
import { Contact, Message, NavItem, User, ActiveCall } from './types';
import { GoogleGenAI } from '@google/genai';
import { MessageSquare, ShieldCheck, Mail, Lock, ArrowRight } from 'lucide-react';

// Default system users to initialize storage if empty - Cleared assignedNumbers as requested
const DEFAULT_SYSTEM_USERS: User[] = [
  { 
    id: 'u1', 
    name: 'System Admin', 
    email: 'admin@smsfluent.com', 
    password: 'password123', 
    role: 'admin', 
    assignedNumbers: [] 
  },
  { id: 'u2', name: 'Sarah Wilson', email: 'sarah@smsfluent.com', password: 'password123', role: 'standard', assignedNumbers: [] },
  { id: 'u3', name: 'James Miller', email: 'james@smsfluent.com', password: 'password123', role: 'standard', assignedNumbers: [] }
];

// Initial mock data for conversations
const DEFAULT_CONVERSATION_DATA: Record<string, { contacts: Contact[], messages: Record<string, Message[]> }> = {
  'u1': {
    contacts: [{ id: 'admin_c1', name: 'System Security', phone: 'SYSTEM', avatar: 'S', lastMessage: 'No threats detected.', lastMessageTime: '08:00', status: 'online' }],
    messages: { 'admin_c1': [{ id: 'am1', text: 'System-wide audit complete. All services operational.', sender: 'them', timestamp: '08:00' }] }
  },
  'u2': {
    contacts: [
      { id: 'sarah_c1', name: 'Alice Johnson', phone: '+1 (555) 123-4567', avatar: 'A', lastMessage: 'Can we sync today?', lastMessageTime: '09:45', status: 'online' },
      { id: 'sarah_c2', name: 'Bob Smith', phone: '+1 (555) 987-6543', avatar: 'B', lastMessage: 'Meeting moved to 2PM.', lastMessageTime: '11:20', status: 'offline' }
    ],
    messages: {
      'sarah_c1': [{ id: 'sm1', text: 'Hey Sarah, are you around?', sender: 'them', timestamp: '09:30' }, { id: 'sm2', text: 'Can we sync today?', sender: 'them', timestamp: '09:45' }],
      'sarah_c2': [{ id: 'sm3', text: 'Meeting moved to 2PM.', sender: 'them', timestamp: '11:20' }]
    }
  },
  'u3': {
    contacts: [{ id: 'james_c1', name: 'Marketing Team', phone: 'GROUP', avatar: 'M', lastMessage: 'New assets uploaded.', lastMessageTime: '13:05', status: 'online' }],
    messages: { 'james_c1': [{ id: 'jm1', text: 'New assets uploaded to the shared drive.', sender: 'them', timestamp: '13:05' }] }
  }
};

const App: React.FC = () => {
  // Global Persisted States
  const [systemUsers, setSystemUsers] = useState<User[]>(() => {
    const saved = localStorage.getItem('sf_system_users');
    return saved ? JSON.parse(saved) : DEFAULT_SYSTEM_USERS;
  });

  const [allUserData, setAllUserData] = useState<Record<string, { contacts: Contact[], messages: Record<string, Message[]> }>>(() => {
    const saved = localStorage.getItem('sf_conversation_data');
    return saved ? JSON.parse(saved) : DEFAULT_CONVERSATION_DATA;
  });

  useEffect(() => {
    localStorage.setItem('sf_system_users', JSON.stringify(systemUsers));
  }, [systemUsers]);

  useEffect(() => {
    localStorage.setItem('sf_conversation_data', JSON.stringify(allUserData));
  }, [allUserData]);

  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [activeNav, setActiveNav] = useState<NavItem>(NavItem.PHONE);
  const [activeSettingsTab, setActiveSettingsTab] = useState<string>('General');
  const [sessionUser, setSessionUser] = useState<User | null>(null);
  const [currentUser, setCurrentUser] = useState<User>({ id: 'u0', name: 'Guest', email: '', role: 'standard', assignedNumbers: [] });
  const [selectedContactId, setSelectedContactId] = useState<string>('');
  const [isTyping, setIsTyping] = useState(false);
  
  // Call State
  const [activeCall, setActiveCall] = useState<ActiveCall | null>(null);

  // Sync current view with persistent data
  const currentViewData = useMemo(() => allUserData[currentUser.id] || { contacts: [], messages: {} }, [allUserData, currentUser.id]);
  const contacts = currentViewData.contacts;
  const messages = currentViewData.messages;

  useEffect(() => {
    if (isLoggedIn && currentUser.id !== 'u0' && !selectedContactId) {
      if (contacts.length > 0) setSelectedContactId(contacts[0].id);
    }
  }, [isLoggedIn, currentUser.id, contacts]);

  const activeContact = useMemo(() => contacts.find(c => c.id === selectedContactId), [contacts, selectedContactId]);

  const handleSendMessage = async (text: string) => {
    if (!selectedContactId) return;
    
    const timestamp = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });
    const newMessage: Message = { id: Date.now().toString(), text, sender: 'me', timestamp };

    const updatedMessages = { ...messages, [selectedContactId]: [...(messages[selectedContactId] || []), newMessage] };
    const updatedContacts = contacts.map(c => c.id === selectedContactId ? { ...c, lastMessage: text, lastMessageTime: timestamp } : c);

    setAllUserData(prev => ({ ...prev, [currentUser.id]: { contacts: updatedContacts, messages: updatedMessages } }));

    if (activeContact?.name.includes('Gemini') || activeContact?.name.includes('System')) {
      setIsTyping(true);
      try {
        const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
        const response = await ai.models.generateContent({
          model: 'gemini-3-flash-preview',
          contents: `User: ${currentUser.name}. Msg: "${text}". Concise reply.`,
        });

        const aiMessage: Message = {
          id: (Date.now() + 1).toString(),
          text: response.text || "Processed.",
          sender: 'them',
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false })
        };

        setAllUserData(prev => {
          const u = prev[currentUser.id];
          const m = { ...u.messages, [selectedContactId]: [...(u.messages[selectedContactId] || []), aiMessage] };
          const c = u.contacts.map(con => con.id === selectedContactId ? { ...con, lastMessage: aiMessage.text, lastMessageTime: aiMessage.timestamp } : con);
          return { ...prev, [currentUser.id]: { contacts: c, messages: m } };
        });
      } catch (e) {
        console.error(e);
      } finally {
        setIsTyping(false);
      }
    }
  };

  const onLoginSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget as HTMLFormElement);
    const email = (formData.get('email') as string) || '';
    
    const user = systemUsers.find(u => u.email.toLowerCase() === email.toLowerCase());

    if (user) {
      setSessionUser(user);
      setCurrentUser(user);
      setIsLoggedIn(true);
      setActiveNav(user.role === 'admin' ? NavItem.ADMIN_PORTAL : NavItem.MESSAGE);
    } else {
      alert("Account not found. It may have been permanently deleted.");
    }
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setSessionUser(null);
    setCurrentUser({ id: 'u0', name: 'Guest', email: '', role: 'standard', assignedNumbers: [] });
    setActiveNav(NavItem.MESSAGE);
    setSelectedContactId('');
    setActiveCall(null);
  };

  const handleInitiateCall = (name: string, phone: string) => {
    if (currentUser.assignedNumbers.length === 0) {
      alert("Outgoing calls are disabled. No verified carrier line is assigned to your account.");
      return;
    }

    const fromPhone = currentUser.assignedNumbers[0];
    
    setActiveCall({
      contactName: name,
      contactPhone: phone,
      fromPhone,
      startTime: Date.now()
    });
  };

  const isImpersonating = sessionUser?.role === 'admin' && currentUser.id !== sessionUser.id;
  const hasAssignedNumbers = currentUser.assignedNumbers.length > 0;

  return (
    <div className="flex h-screen bg-white">
      {isLoggedIn && activeNav !== NavItem.ADMIN_PORTAL && (
        <Sidebar 
          activeNav={activeNav} 
          onNavChange={setActiveNav} 
          onOpenSettingsTab={(tab) => { setActiveNav(NavItem.SETTINGS); setActiveSettingsTab(tab); }}
          currentUser={currentUser}
          sessionUser={sessionUser!}
          onLogout={handleLogout}
          onReturnToAdmin={() => { setCurrentUser(sessionUser!); setActiveNav(NavItem.ADMIN_PORTAL); }}
        />
      )}
      <div className="flex flex-1 overflow-hidden relative">
        {!isLoggedIn ? (
          <div className="min-h-screen w-full bg-[#F9FAFB] flex flex-col items-center justify-center p-6">
            <div className="w-full max-w-md">
              <div className="flex flex-col items-center mb-10">
                <div className="w-16 h-16 bg-blue-700 rounded-2xl flex items-center justify-center text-white font-black text-3xl shadow-2xl shadow-blue-500/20 mb-6">S</div>
                <h1 className="text-3xl font-black text-[#001D3D] tracking-tight">SmsFluent Login</h1>
              </div>
              <div className="bg-white rounded-[2.5rem] p-10 shadow-xl border border-gray-100">
                <form onSubmit={onLoginSubmit} className="space-y-6">
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Identity</label>
                    <div className="relative">
                      <Mail className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input name="email" type="email" required placeholder="admin@smsfluent.com" className="w-full bg-gray-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-bold text-gray-900 outline-none" />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <label className="text-[10px] font-black text-gray-400 uppercase tracking-widest px-1">Passphrase</label>
                    <div className="relative">
                      <Lock className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                      <input name="password" type="password" required placeholder="••••••••" className="w-full bg-gray-50 border-none rounded-2xl py-4 pl-12 pr-4 text-sm font-bold text-gray-900 outline-none" />
                    </div>
                  </div>
                  <button type="submit" className="w-full bg-blue-600 text-white font-black py-4 rounded-2xl flex items-center justify-center group">
                    Enter App
                    <ArrowRight className="ml-2 w-4 h-4 group-hover:translate-x-1 transition-transform" />
                  </button>
                </form>
              </div>
            </div>
          </div>
        ) : (
          <>
            {isImpersonating && <div className="absolute top-0 left-0 right-0 h-1 bg-orange-500 z-[100] animate-pulse" />}
            {activeNav === NavItem.PHONE && <PhoneView onInitiateCall={handleInitiateCall} hasAssignedNumbers={hasAssignedNumbers} />}
            {activeNav === NavItem.MESSAGE && (
              <>
                <MessageList contacts={contacts} selectedId={selectedContactId} onSelect={setSelectedContactId} onNewText={() => setActiveNav(NavItem.NEW_TEXT)} />
                {activeContact ? (
                  <ChatWindow 
                    contact={activeContact} 
                    messages={messages[selectedContactId] || []} 
                    onSendMessage={handleSendMessage} 
                    onInitiateCall={() => handleInitiateCall(activeContact.name, activeContact.phone)} 
                    hasAssignedNumbers={hasAssignedNumbers}
                    isTyping={isTyping} 
                  />
                ) : (
                  <div className="flex-1 flex flex-col items-center justify-center text-center bg-gray-50">
                    <div className="w-20 h-20 bg-gray-100 rounded-full flex items-center justify-center mb-4"><MessageSquare className="w-10 h-10 text-gray-300" /></div>
                    <h2 className="text-xl font-bold text-gray-800">Ready to chat</h2>
                  </div>
                )}
              </>
            )}
            {activeNav === NavItem.NEW_TEXT && (
              <>
                <MessageList contacts={contacts} selectedId="" onSelect={(id) => { setSelectedContactId(id); setActiveNav(NavItem.MESSAGE); }} onNewText={() => setActiveNav(NavItem.NEW_TEXT)} />
                <NewTextView onSend={(r, m) => {
                  const u = { ...allUserData[currentUser.id] } || { contacts: [], messages: {} };
                  r.forEach(phone => {
                    const cId = `c_${phone}`;
                    if (!u.contacts.find(c => c.id === cId)) {
                      u.contacts.push({ id: cId, name: phone, phone, avatar: '#', lastMessage: m, lastMessageTime: 'Now', status: 'offline' });
                    }
                    u.messages[cId] = [...(u.messages[cId] || []), { id: Date.now().toString(), text: m, sender: 'me', timestamp: 'Now' }];
                  });
                  setAllUserData(prev => ({ ...prev, [currentUser.id]: u }));
                  setActiveNav(NavItem.MESSAGE);
                }} userRole={currentUser.role} assignedNumbers={currentUser.assignedNumbers} />
              </>
            )}
            {activeNav === NavItem.ADMIN_PORTAL && sessionUser?.role === 'admin' && (
              <AdminPortal 
                onLoginAs={(u) => { setCurrentUser(u); setActiveNav(NavItem.MESSAGE); }} 
                onLogout={handleLogout} 
                systemUsers={systemUsers} 
                setSystemUsers={setSystemUsers} 
              />
            )}
            {activeNav === NavItem.SETTINGS && <SettingsView activeTab={activeSettingsTab} onTabChange={setActiveSettingsTab} />}
            {(activeNav === NavItem.VIDEO || activeNav === NavItem.CONTACTS) && <div className="flex-1 flex items-center justify-center text-gray-400 font-medium">Coming Soon</div>}
          </>
        )}
      </div>

      {/* Global Call Overlay */}
      {activeCall && (
        <CallInterface call={activeCall} onEndCall={() => setActiveCall(null)} />
      )}
    </div>
  );
};

export default App;
