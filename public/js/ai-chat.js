// public/js/ai-chat.js — AI Assistant View (with language support)

let chatMessagesHistory = [];

window.renderAIChat = function() {
  const container = document.getElementById('viewContainer');
  container.innerHTML = `
    <div class="page-header">
      <div>
        <h1 class="page-title">${window.t('ai_chat_title')}</h1>
        <p class="page-subtitle">${window.t('ai_chat_sub')}</p>
      </div>
    </div>

    <div class="ai-chat-container">
      <!-- Chat Messages Window -->
      <div class="chat-messages" id="chatMessages">
        <div class="chat-welcome" id="chatWelcome">
          <span class="chat-welcome-icon">✦</span>
          <h3>${window.t('chat_welcome_title')}</h3>
          <p>${window.t('chat_welcome_text')}</p>
          
          <div class="prompt-chips">
            <button class="prompt-chip" data-prompt="${window.t('chip_plan')}">${window.t('chip_plan')}</button>
            <button class="prompt-chip" data-prompt="${window.t('chip_quiz')}">${window.t('chip_quiz')}</button>
            <button class="prompt-chip" data-prompt="${window.t('chip_explain')}">${window.t('chip_explain')}</button>
            <button class="prompt-chip" data-prompt="${window.t('chip_motivate')}">${window.t('chip_motivate')}</button>
          </div>
        </div>
      </div>

      <!-- Chat Input Area -->
      <div class="chat-input-area">
        <div class="chat-input-row">
          <textarea class="chat-input" id="chatInput" placeholder="${window.t('chat_placeholder')}" rows="1" maxlength="2000"></textarea>
          <button class="chat-send-btn" id="chatSendBtn" aria-label="Send message">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>
          </button>
        </div>
        <div class="chat-context-row">
          <label class="context-toggle">
            <input type="checkbox" id="chatContextCheck" checked />
            <span>${window.t('include_context')}</span>
          </label>
          <span class="char-count" id="charCount">0 / 2000</span>
        </div>
      </div>
    </div>
  `;

  const chatInput   = document.getElementById('chatInput');
  const chatSendBtn = document.getElementById('chatSendBtn');

  chatInput.addEventListener('input', () => {
    chatInput.style.height = 'auto';
    chatInput.style.height = Math.min(chatInput.scrollHeight, 120) + 'px';
    document.getElementById('charCount').textContent = `${chatInput.value.length} / 2000`;
  });

  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  });

  chatSendBtn.addEventListener('click', sendMessage);

  document.getElementById('viewContainer').addEventListener('click', (e) => {
    const chip = e.target.closest('.prompt-chip');
    if (chip) {
      chatInput.value = chip.dataset.prompt;
      chatInput.focus();
      chatInput.dispatchEvent(new Event('input'));
    }
  });

  if (chatMessagesHistory.length > 0) {
    const chatWelcome = document.getElementById('chatWelcome');
    if (chatWelcome) chatWelcome.remove();
    chatMessagesHistory.forEach(msg => appendMessageUI(msg.role, msg.content));
    scrollToBottom();
  }
};

async function sendMessage() {
  const chatInput = document.getElementById('chatInput');
  const text = chatInput.value.trim();
  if (!text) return;

  chatInput.value = '';
  chatInput.style.height = 'auto';
  document.getElementById('charCount').textContent = '0 / 2000';

  const welcome = document.getElementById('chatWelcome');
  if (welcome) welcome.remove();

  appendMessageUI('user', text);
  chatMessagesHistory.push({ role: 'user', content: text });
  scrollToBottom();
  showTypingIndicator();
  scrollToBottom();

  try {
    const includeContext = document.getElementById('chatContextCheck').checked;
    const response = await api.ai.chat({
      messages:       chatMessagesHistory,
      includeContext,
      lang:           window.currentLang   // pass current language to backend
    });

    removeTypingIndicator();
    appendMessageUI('bot', response.reply);
    chatMessagesHistory.push({ role: 'bot', content: response.reply });
  } catch (err) {
    removeTypingIndicator();
    appendMessageUI('bot', `⚠️ ${err.message}`);
  } finally {
    scrollToBottom();
  }
}

function appendMessageUI(role, text) {
  const chatMessages = document.getElementById('chatMessages');
  const msgEl = document.createElement('div');
  msgEl.className = `message ${role}`;

  const isBot        = role === 'bot';
  const avatarText   = isBot ? '✦' : ((appState.user?.full_name || appState.user?.email || 'U').charAt(0).toUpperCase());
  const avatarClass  = isBot ? 'bot' : 'user-av';

  let formattedText = escHtml(text);
  formattedText = formattedText
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.*?)\*/g, '<em>$1</em>')
    .replace(/`(.*?)`/g, '<code>$1</code>')
    .replace(/\n- (.*?)(?=\n|$)/g, '\n<li>$1</li>')
    .replace(/(<li>.*?<\/li>)/gs, '<ul>$1</ul>')
    .replace(/<\/ul>\s*<ul>/g, '')
    .replace(/\n\d+\.\s+(.*?)(?=\n|$)/g, '\n<li>$1</li>')
    .replace(/(<li>.*?<\/li>)/gs, '<ol>$1</ol>')
    .replace(/<\/ol>\s*<ol>/g, '')
    .replace(/\n/g, '<br>');

  msgEl.innerHTML = `
    <div class="msg-avatar ${avatarClass}">${avatarText}</div>
    <div class="msg-content">${formattedText}</div>
  `;
  chatMessages.appendChild(msgEl);
}

function showTypingIndicator() {
  const chatMessages = document.getElementById('chatMessages');
  const indicator = document.createElement('div');
  indicator.id = 'typingIndicator';
  indicator.className = 'message bot';
  indicator.innerHTML = `
    <div class="msg-avatar bot">✦</div>
    <div class="msg-content">
      <div class="typing-indicator">
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
        <span class="typing-dot"></span>
      </div>
    </div>
  `;
  chatMessages.appendChild(indicator);
}

function removeTypingIndicator() {
  const indicator = document.getElementById('typingIndicator');
  if (indicator) indicator.remove();
}

function scrollToBottom() {
  const chatMessages = document.getElementById('chatMessages');
  chatMessages.scrollTop = chatMessages.scrollHeight;
}
