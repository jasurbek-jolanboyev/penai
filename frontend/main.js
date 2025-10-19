// main.js (ES module)
const BACKEND_URL = (function(){
  // change this to your Render.com backend URL, e.g.:
  // return 'https://your-backend.onrender.com';
  return window.location.origin; // default for local dev if backend proxied
})();

const icons = window.lucide;
icons.createIcons();

// Elements
const el = id => document.getElementById(id);
const conversationHistory = el('conversation-history');
const chatContainer = el('chat-container');
const newChatBtn = el('new-chat-btn');
const messageInput = el('message-input');
const sendButton = el('send-button');
const voiceBtn = el('voice-btn');
const loginOpen = el('login-open');
const authModal = el('auth-modal');
const loginBtn = el('login-btn');
const showRegister = el('show-register');
const registerForm = el('register-form');
const registerBtn = el('register-btn');
const closeAuth = el('close-auth');
const hideRegister = el('hide-register');
const profileBtn = el('profile-btn');
const profileModal = el('profile-modal');
const profileClose = el('profile-close');
const profileInfo = el('profile-info');
const profileLogout = el('profile-logout');
const profileTariffs = el('profile-tariffs');
const profileReferral = el('profile-referral');
const tariffsBtn = el('tariffs-btn');
const tariffsModal = el('tariffs-modal');
const tariffsClose = el('tariffs-close');
const selectPlanButtons = document.querySelectorAll('.select-plan');
const paymentSection = el('payment-section');
const submitPayment = el('submit-payment');
const paymentReceipt = el('payment-receipt');
const toast = el('toast');
const themeToggle = el('theme-toggle');
const themeIcon = el('theme-icon');
const menuToggle = el('menu-toggle');
const sidebar = el('sidebar');
const adminOpenBtn = el('admin-open-btn');
const supportBtn = el('support-btn');

// state
let conversations = {};
let currentConversationId = null;
let chatHistory = [];
let currentUser = JSON.parse(localStorage.getItem('pen_current_user') || 'null');
let currentPlan = 'basic';
let isVoiceActive = false;
let recognition = null; // SpeechRecognition
let synth = window.speechSynthesis;

// helpers
function toastShow(msg, time=3000){
  toast.textContent = msg;
  toast.classList.remove('hidden');
  setTimeout(()=>toast.classList.add('hidden'), time);
}
function createMessageElement(message){
  const wrapper = document.createElement('div');
  wrapper.className = `flex items-start gap-4 message ${message.role==='user' ? 'justify-end flex-row-reverse' : ''}`;
  const icon = document.createElement('div');
  icon.className = `flex-shrink-0 w-10 h-10 rounded-full flex items-center justify-center text-white ${message.role==='user' ? 'bg-gray-500' : 'bg-indigo-600'}`;
  icon.innerHTML = message.role==='user' ? `<i data-lucide="user" class="w-5 h-5"></i>` : `<i data-lucide="sparkles" class="w-5 h-5"></i>`;
  const content = document.createElement('div');
  content.className = `prose max-w-[80%] p-4 rounded-xl ${message.role==='user' ? 'bg-indigo-600 text-white' : 'bg-gray-100 dark:bg-gray-800'}`;
  content.textContent = message.text;
  wrapper.appendChild(icon);
  wrapper.appendChild(content);
  icons.createIcons({nodes:[wrapper]});
  return { wrapper, content };
}
function renderMarkdownIn(elm){
  const raw = elm.textContent;
  elm.innerHTML = marked.parse(raw, { breaks: true, gfm: true });
  elm.querySelectorAll('pre code').forEach(block => {
    hljs.highlightElement(block);
    const pre = block.parentElement;
    const btn = document.createElement('button');
    btn.className = 'copy-btn';
    btn.innerHTML = '<i data-lucide="copy" class="w-4 h-4"></i><span>Copy</span>';
    pre.appendChild(btn);
    icons.createIcons({nodes:[btn]});
    btn.addEventListener('click', ()=> {
      navigator.clipboard.writeText(block.innerText).then(()=>{
        btn.querySelector('span').textContent = 'Copied!';
        setTimeout(()=>btn.querySelector('span').textContent = 'Copy',2000);
      });
    });
  });
}
function scrollToBottom(){ chatContainer.scrollTo({top: chatContainer.scrollHeight, behavior: 'smooth'}); }

// conversation functions
function startNewChat(){
  currentConversationId = `conv_${Date.now()}`;
  conversations[currentConversationId] = { id: currentConversationId, title: 'New Chat', history: [] };
  chatHistory = conversations[currentConversationId].history;
  chatContainer.innerHTML = '';
  const welcome = createMessageElement({role:'model', text:"Hello! I'm Pen.ai. How can I help you today?"});
  chatContainer.appendChild(welcome.wrapper);
  renderMarkdownIn(welcome.content);
  updateConversationList();
}
function updateConversationList(){
  conversationHistory.innerHTML = '';
  Object.values(conversations).sort((a,b)=> b.id.localeCompare(a.id)).forEach(conv=>{
    const btn = document.createElement('button');
    btn.className = `w-full text-left p-3 rounded-xl truncate text-sm transition-colors shadow-sm ${conv.id===currentConversationId ? 'bg-gray-200 dark:bg-gray-700' : 'hover:bg-gray-200 dark:hover:bg-gray-700'}`;
    btn.textContent = conv.title;
    btn.onclick = ()=> switchConversation(conv.id);
    conversationHistory.appendChild(btn);
  });
}
function switchConversation(id){
  if(!conversations[id]) return;
  currentConversationId = id;
  chatHistory = conversations[id].history;
  chatContainer.innerHTML = '';
  if(chatHistory.length === 0) {
    startNewChat();
    return;
  }
  chatHistory.forEach(m => {
    const { wrapper, content } = createMessageElement(m);
    chatContainer.appendChild(wrapper);
    if(m.role==='model') renderMarkdownIn(content);
  });
  updateConversationList();
  scrollToBottom();
}

// persistence
function saveConversations(){
  if(!currentUser) return;
  localStorage.setItem(`chatConversations_${currentUser.phone}`, JSON.stringify(conversations));
  localStorage.setItem(`currentConversationId_${currentUser.phone}`, currentConversationId);
}
function loadConversations(){
  if(!currentUser) return;
  const saved = localStorage.getItem(`chatConversations_${currentUser.phone}`);
  const savedId = localStorage.getItem(`currentConversationId_${currentUser.phone}`);
  if(saved) {
    conversations = JSON.parse(saved);
    currentConversationId = savedId || Object.keys(conversations).sort().pop();
    switchConversation(currentConversationId);
  } else startNewChat();
}

// API calls
async function apiPost(path, body, extra = {}) {
  const headers = {'Content-Type':'application/json'};
  if(currentUser) headers['X-User-Phone'] = currentUser.phone;
  const res = await fetch(BACKEND_URL + path, {
    method:'POST',
    headers,
    body: JSON.stringify(body),
    ...extra
  });
  return res;
}
async function sendMessageToBackend(prompt){
  if(!currentUser) { addModelMessage("Please login to use Pen.ai."); return; }
  addUserMessage(prompt);
  // show typing indicator
  showTypingIndicator();
  try {
    const payload = { userId: currentUser._id || currentUser.phone, prompt, plan: currentPlan };
    const res = await apiPost('/api/chat', payload);
    if(res.status === 429){
      hideTypingIndicator();
      showRateLimitModal();
      return;
    }
    const data = await res.json();
    if(!res.ok) {
      addModelMessage(data.error || 'Server error');
    } else {
      addModelMessage(data.reply || 'No reply');
      // speak if enabled
      if(localStorage.getItem('pen_voice_response') === 'true') speakText(data.reply || '');
    }
  } catch(err){
    addModelMessage('Network error: ' + err.message);
  } finally {
    hideTypingIndicator();
    saveConversations();
  }
}

// message helpers
function addUserMessage(text){
  const msg = { role:'user', text };
  if(conversations[currentConversationId]) conversations[currentConversationId].history.push(msg);
  const { wrapper } = createMessageElement(msg);
  chatContainer.appendChild(wrapper);
}
function addModelMessage(text){
  const msg = { role:'model', text };
  if(conversations[currentConversationId]) conversations[currentConversationId].history.push(msg);
  const { wrapper, content } = createMessageElement(msg);
  chatContainer.appendChild(wrapper);
  renderMarkdownIn(content);
  scrollToBottom();
}

// typing indicator
let typingEl = null;
function showTypingIndicator(){
  if(typingEl) return;
  typingEl = document.createElement('div');
  typingEl.className = 'flex items-start gap-4 message';
  typingEl.innerHTML = `
    <div class="w-10 h-10 rounded-full bg-indigo-600 flex items-center justify-center text-white"><i data-lucide="sparkles"></i></div>
    <div class="prose max-w-[80%] p-3 rounded-xl bg-gray-100 dark:bg-gray-800 typing-indicator"><span></span><span></span><span></span></div>
  `;
  icons.createIcons({nodes:[typingEl]});
  chatContainer.appendChild(typingEl);
  scrollToBottom();
}
function hideTypingIndicator(){
  if(typingEl){ typingEl.remove(); typingEl = null; }
}

// Rate limit modal (simple)
function showRateLimitModal(){
  toastShow('API limit reached for your plan. Upgrade or try later.', 5000);
}

// voice functions (Web Speech API)
function initSpeechRecognition(){
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SpeechRecognition) return null;
  recognition = new SpeechRecognition();
  recognition.lang = 'en-US';
  recognition.interimResults = false;
  recognition.maxAlternatives = 1;
  recognition.onresult = (e) => {
    const text = e.results[0][0].transcript;
    messageInput.value = text;
    handleSend();
  };
  recognition.onend = ()=> {
    isVoiceActive = false;
    voiceBtn.classList.remove('active');
    document.getElementById('faceCanvas').classList.add('hidden');
  };
  recognition.onerror = (e)=> {
    isVoiceActive = false;
    voiceBtn.classList.remove('active');
    document.getElementById('faceCanvas').classList.add('hidden');
    toastShow('Voice error: '+ e.error, 3000);
  };
  return recognition;
}
function startVoice(){
  if(!currentUser){ addModelMessage('Please log in to use voice chat.'); return; }
  if(!recognition) initSpeechRecognition();
  if(!recognition) { toastShow('Speech Recognition not supported in this browser.'); return; }
  isVoiceActive = true;
  voiceBtn.classList.add('active');
  document.getElementById('faceCanvas').classList.remove('hidden');
  recognition.start();
}
function stopVoice(){
  if(recognition) recognition.stop();
  isVoiceActive = false;
  voiceBtn.classList.remove('active');
  document.getElementById('faceCanvas').classList.add('hidden');
}
function speakText(txt){
  if(!txt) return;
  if(!('speechSynthesis' in window)) return;
  const u = new SpeechSynthesisUtterance(txt);
  u.lang = 'en-US';
  u.rate = 1;
  u.pitch = 1;
  synth.cancel();
  synth.speak(u);
}

// UI event handlers
sendButton.addEventListener('click', ()=> {
  const v = messageInput.value.trim();
  if(!v) return;
  sendMessageToBackend(v);
  messageInput.value = '';
});
messageInput.addEventListener('keydown', (e)=> {
  if(e.key === 'Enter' && !e.shiftKey){ e.preventDefault(); sendButton.click(); }
});
newChatBtn.addEventListener('click', ()=> {
  startNewChat();
  saveConversations();
});
voiceBtn.addEventListener('click', ()=> {
  if(isVoiceActive) stopVoice(); else startVoice();
});
loginOpen.addEventListener('click', ()=> { authModal.classList.remove('hidden'); document.getElementById('auth-title').textContent='Login'; });
closeAuth.addEventListener('click', ()=> authModal.classList.add('hidden'));
showRegister.addEventListener('click', ()=> {
  registerForm.classList.remove('hidden');
  document.getElementById('auth-title').textContent='Register';
});
hideRegister.addEventListener('click', ()=> {
  registerForm.classList.add('hidden');
  document.getElementById('auth-title').textContent='Login';
});

// Register
registerBtn.addEventListener('click', async ()=>{
  const phone = document.getElementById('reg-phone').value.trim();
  const name = document.getElementById('reg-name').value.trim();
  const surname = document.getElementById('reg-surname').value.trim();
  const address = document.getElementById('reg-address').value.trim();
  const passport = document.getElementById('reg-passport').value.trim();
  const password = document.getElementById('reg-password').value.trim();
  if(!phone||!name||!surname||!address||!passport||!password){ toastShow('Fill all fields'); return; }
  try{
    const res = await fetch(BACKEND_URL + '/api/auth/register', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({phone,name,surname,address,passport,password})
    });
    const data = await res.json();
    if(!res.ok) { toastShow(data.error || 'Register failed'); return; }
    toastShow('Registered. Please login.');
    registerForm.classList.add('hidden');
    document.getElementById('auth-title').textContent = 'Login';
  }catch(e){ toastShow('Network error'); }
});

// Login
loginBtn.addEventListener('click', async ()=>{
  const phone = document.getElementById('login-phone').value.trim();
  const password = document.getElementById('login-password').value.trim();
  if(!phone||!password) { toastShow('Enter credentials'); return; }
  try{
    const res = await fetch(BACKEND_URL + '/api/auth/login', {
      method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify({phone,password})
    });
    const data = await res.json();
    if(!res.ok) { toastShow(data.error || 'Login failed'); return; }
    currentUser = data;
    localStorage.setItem('pen_current_user', JSON.stringify(currentUser));
    // update client plan info
    currentPlan = currentUser.plan || 'basic';
    // load conversations
    loadConversations();
    authModal.classList.add('hidden');
    toastShow('Logged in');
  }catch(e){ toastShow('Network error'); }
});

// Profile
profileBtn.addEventListener('click', ()=> {
  if(!currentUser){ authModal.classList.remove('hidden'); return; }
  renderProfile();
  profileModal.classList.remove('hidden');
});
profileClose.addEventListener('click', ()=> profileModal.classList.add('hidden'));
profileLogout.addEventListener('click', ()=> {
  localStorage.removeItem('pen_current_user');
  currentUser = null;
  profileModal.classList.add('hidden');
  startNewChat();
  toastShow('Logged out');
});
profileTariffs.addEventListener('click', ()=> { tariffsModal.classList.remove('hidden'); profileModal.classList.add('hidden'); });
profileReferral.addEventListener('click', ()=> {
  if(!currentUser) { toastShow('Login first'); return; }
  const link = `${window.location.origin}/?ref=${encodeURIComponent(currentUser.phone)}`;
  navigator.clipboard.writeText(link).then(()=> toastShow('Referral link copied'));
});

// Tariffs
tariffsBtn.addEventListener('click', ()=> tariffsModal.classList.remove('hidden'));
tariffsClose.addEventListener('click', ()=> tariffsModal.classList.add('hidden'));

selectPlanButtons.forEach(btn => {
  btn.addEventListener('click', (e) => {
    const plan = e.currentTarget.dataset.plan;
    if(plan === 'basic'){
      // just set locally
      if(!currentUser){ toastShow('Login first'); tariffsModal.classList.add('hidden'); return; }
      currentPlan = 'basic';
      currentUser.plan = 'basic';
      localStorage.setItem('pen_current_user', JSON.stringify(currentUser));
      toastShow('Switched to Basic (free)');
      tariffsModal.classList.add('hidden');
      return;
    }
    // for premium/business show payment section
    paymentSection.classList.remove('hidden');
    paymentSection.dataset.plan = plan;
  });
});

// Submit payment
submitPayment.addEventListener('click', async ()=>{
  if(!currentUser){ toastShow('Login first'); return; }
  const file = paymentReceipt.files[0];
  if(!file){ toastShow('Select receipt'); return; }
  const formData = new FormData();
  formData.append('userId', currentUser._id || currentUser.phone);
  formData.append('plan', paymentSection.dataset.plan);
  formData.append('receipt', file);
  try{
    const res = await fetch(BACKEND_URL + '/api/payments', { method: 'POST', body: formData });
    const data = await res.json();
    if(!res.ok) { toastShow(data.error || 'Payment upload failed'); return; }
    toastShow('Payment submitted. Await admin confirmation.');
    paymentSection.classList.add('hidden');
    tariffsModal.classList.add('hidden');
  }catch(e){ toastShow('Network error'); }
});

// admin panel open -> open Telegram link to admin for quick login in server side
adminOpenBtn.addEventListener('click', ()=> {
  const adminTel = '+998958883851';
  const message = encodeURIComponent('Admin panel access requested');
  window.open(`https://t.me/penai_admin?text=${message}`, '_blank');
});

// support
supportBtn.addEventListener('click', ()=> window.open('https://t.me/penai_support', '_blank'));

// settings: theme
themeToggle.addEventListener('click', ()=> {
  document.documentElement.classList.toggle('dark');
  const dark = document.documentElement.classList.contains('dark');
  themeIcon.setAttribute('data-lucide', dark ? 'moon' : 'sun');
  icons.createIcons();
  localStorage.setItem('pen_theme', dark ? 'dark' : 'light');
});

// menu for mobile
menuToggle.addEventListener('click', ()=> {
  sidebar.classList.toggle('hidden');
});

// profile rendering
function renderProfile(){
  if(!currentUser){ profileInfo.innerHTML = '<p>Please login.</p>'; return; }
  const plan = currentPlan || currentUser.plan || 'basic';
  const referralLink = `${window.location.origin}/?ref=${encodeURIComponent(currentUser.phone)}`;
  profileInfo.innerHTML = `
    <div class="space-y-1">
      <p><strong>Phone:</strong> ${currentUser.phone}</p>
      <p><strong>Name:</strong> ${currentUser.name || ''} ${currentUser.surname || ''}</p>
      <p><strong>Address:</strong> ${currentUser.address || ''}</p>
      <p><strong>Passport:</strong> ${currentUser.passport || ''}</p>
      <p><strong>Plan:</strong> ${plan}</p>
      <p><strong>Referral:</strong> <span class="text-sm text-indigo-600 break-all">${referralLink}</span></p>
    </div>
  `;
}

// load on start
(function init(){
  // load theme
  const savedTheme = localStorage.getItem('pen_theme') || 'dark';
  if(savedTheme === 'dark') document.documentElement.classList.add('dark');
  icons.createIcons();

  // load user and conversations
  if(currentUser) {
    currentPlan = currentUser.plan || 'basic';
    loadConversations();
  } else {
    startNewChat();
  }
  // Initialize speech recognition if available
  if(window.SpeechRecognition || window.webkitSpeechRecognition) initSpeechRecognition();

})();
