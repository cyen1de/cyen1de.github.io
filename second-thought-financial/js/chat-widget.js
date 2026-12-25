/* ==========================================================================
   Second Thought Financial — Floating AI Chat Widget
   Connects to Cloudflare Worker proxy, rotates 9-category starter questions,
   maintains Gemini conversationHistory, and renders safe Markdown replies.
   ========================================================================== */

(function () {
  'use strict';

  var ENDPOINT = 'https://gemini-chat-proxy.secondthoughtfinancial.workers.dev';
  var GREETING =
    'Hi! Ask me anything about banking, credit cards, taxes, or investing, or pick a question below.';
  var DISCLAIMER = 'Educational info only, not financial advice.';

  var STARTER_POOL = [
    { category: 'Banking', text: 'What are good banking options for teens?' },
    { category: 'Paychecks & Taxes', text: 'Do teens have to file taxes?' },
    { category: 'Budgeting', text: 'How should I budget my money?' },
    { category: 'Credit', text: 'How do I start building credit?' },
    { category: 'Student Loans', text: 'What are subsidized student loans?' },
    { category: 'Managing Debt', text: 'What is Buy Now, Pay Later?' },
    { category: 'Investing & Retirement', text: 'What is a Roth IRA?' },
    { category: 'Fraud & Identity Protection', text: 'How can I spot a payment app scam?' },
    { category: 'Life After Graduation', text: 'What should I know before renting my first apartment?' }
  ];

  var QUEUE_STORAGE_KEY = 'stf_chat_starter_queue_v1';
  var SCROLL_COMPACT_DOWN = 160;
  var SCROLL_EXPAND_UP = 100;
  var isCompact = false;
  var conversationHistory = [];
  var isOpen = false;
  var isLoading = false;
  var hasUserChatted = false;

  // DOM references
  var rootEl, launcherBtn, panelEl, messagesEl, startersEl, formEl, inputEl, sendBtn, resetBtn, closeBtn;

  function shuffleArray(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function loadQueue() {
    try {
      var raw = sessionStorage.getItem(QUEUE_STORAGE_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch (e) {
      // sessionStorage unavailable
    }
    return [];
  }

  function saveQueue(queue) {
    try {
      sessionStorage.setItem(QUEUE_STORAGE_KEY, JSON.stringify(queue));
    } catch (e) {
      // ignore storage errors
    }
  }

  // Draw 4 non-repeating starter questions across rotations
  function getNextFourStarters() {
    var queue = loadQueue();
    var picked = [];
    var pickedSet = {};

    while (picked.length < 4) {
      if (queue.length === 0) {
        var allIndices = [];
        for (var i = 0; i < STARTER_POOL.length; i++) {
          if (!pickedSet[i]) {
            allIndices.push(i);
          }
        }
        queue = shuffleArray(allIndices);
      }
      var idx = queue.shift();
      if (typeof idx === 'number' && STARTER_POOL[idx] && !pickedSet[idx]) {
        picked.push(STARTER_POOL[idx]);
        pickedSet[idx] = true;
      }
    }

    saveQueue(queue);
    return picked;
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function sanitizeUrl(url) {
    var trimmed = String(url || '').trim();
    if (/^(https?:\/\/|mailto:|\/|\.\.\/|[a-zA-Z0-9_-]+\/)/.test(trimmed)) {
      return trimmed;
    }
    return null;
  }

  function formatInlineMarkdown(text) {
    var escaped = escapeHtml(text);

    // Inline code `code`
    escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

    // Markdown links [Title](url)
    escaped = escaped.replace(/\[([^\]]+)\]\(([^)\s]+)\)/g, function (_m, label, rawUrl) {
      var safeUrl = sanitizeUrl(rawUrl);
      if (!safeUrl) {
        return label;
      }
      var isExternal =
        /^https?:\/\//i.test(safeUrl) &&
        !/^https?:\/\/(www\.)?secondthoughtfinancial\.com/i.test(safeUrl);
      var attrs = isExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
      return '<a href="' + safeUrl + '"' + attrs + '>' + label + '</a>';
    });

    // Bold **text**
    escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

    // Italic *text*
    escaped = escaped.replace(/(^|[^*])\*([^*]+)\*(?!\*)/g, '$1<em>$2</em>');

    return escaped;
  }

  function renderMarkdown(text) {
    var normalized = String(text || '').replace(/\r\n/g, '\n').trim();
    if (!normalized) return '';

    var lines = normalized.split('\n');
    var html = [];
    var inUl = false;
    var inOl = false;
    var paragraphBuf = [];

    function flushParagraph() {
      if (paragraphBuf.length) {
        html.push('<p>' + paragraphBuf.map(formatInlineMarkdown).join('<br>') + '</p>');
        paragraphBuf = [];
      }
    }

    function closeLists() {
      if (inUl) {
        html.push('</ul>');
        inUl = false;
      }
      if (inOl) {
        html.push('</ol>');
        inOl = false;
      }
    }

    for (var i = 0; i < lines.length; i++) {
      var line = lines[i].trim();

      if (!line) {
        flushParagraph();
        closeLists();
        continue;
      }

      var headingMatch = line.match(/^#{1,4}\s+(.*)$/);
      var ulMatch = line.match(/^[-*•]\s+(.*)$/);
      var olMatch = line.match(/^\d+\.\s+(.*)$/);

      if (headingMatch) {
        flushParagraph();
        closeLists();
        html.push('<h4 class="stf-chat-heading">' + formatInlineMarkdown(headingMatch[1]) + '</h4>');
      } else if (ulMatch) {
        flushParagraph();
        if (inOl) {
          html.push('</ol>');
          inOl = false;
        }
        if (!inUl) {
          html.push('<ul>');
          inUl = true;
        }
        html.push('<li>' + formatInlineMarkdown(ulMatch[1]) + '</li>');
      } else if (olMatch) {
        flushParagraph();
        if (inUl) {
          html.push('</ul>');
          inUl = false;
        }
        if (!inOl) {
          html.push('<ol>');
          inOl = true;
        }
        html.push('<li>' + formatInlineMarkdown(olMatch[1]) + '</li>');
      } else {
        closeLists();
        paragraphBuf.push(line);
      }
    }

    flushParagraph();
    closeLists();
    return html.join('');
  }

  function scrollToBottom() {
    if (messagesEl) {
      messagesEl.scrollTop = messagesEl.scrollHeight;
    }
  }

  function scrollToBubbleStart(bubble) {
    if (!messagesEl || !bubble) return;
    var targetTop = Math.max(0, bubble.offsetTop - 12);
    if (typeof messagesEl.scrollTo === 'function') {
      messagesEl.scrollTo({ top: targetTop, behavior: 'smooth' });
    } else {
      messagesEl.scrollTop = targetTop;
    }
  }

  function appendMessageBubble(role, text, scrollMode) {
    var bubble = document.createElement('div');
    bubble.className = 'stf-chat-msg stf-chat-msg--' + (role === 'user' ? 'user' : 'bot');
    if (role === 'user') {
      bubble.textContent = text;
    } else {
      bubble.innerHTML = renderMarkdown(text);
    }
    messagesEl.appendChild(bubble);

    if (scrollMode === 'top') {
      scrollToBubbleStart(bubble);
    } else if (scrollMode !== 'none') {
      scrollToBottom();
    }
    return bubble;
  }

  function appendErrorBubble(failedText) {
    var bubble = document.createElement('div');
    bubble.className = 'stf-chat-msg stf-chat-msg--error';
    bubble.setAttribute('role', 'alert');

    var p = document.createElement('p');
    p.textContent =
      'Sorry, I could not reach the assistant right now. Please try again in a moment.';
    bubble.appendChild(p);

    var retryBtn = document.createElement('button');
    retryBtn.type = 'button';
    retryBtn.className = 'stf-chat-retry-btn';
    retryBtn.textContent = 'Retry';
    retryBtn.addEventListener('click', function () {
      if (isLoading) return;
      bubble.remove();
      sendToBackend(failedText, true);
    });
    bubble.appendChild(retryBtn);

    messagesEl.appendChild(bubble);
    scrollToBottom();
  }

  function showTypingIndicator() {
    var el = document.createElement('div');
    el.className = 'stf-chat-typing';
    el.id = 'stf-chat-typing';
    el.setAttribute('aria-label', 'Assistant is typing');
    el.innerHTML =
      '<span class="stf-chat-typing-dot"></span>' +
      '<span class="stf-chat-typing-dot"></span>' +
      '<span class="stf-chat-typing-dot"></span>';
    messagesEl.appendChild(el);
    scrollToBottom();
    return el;
  }

  function removeTypingIndicator() {
    var el = document.getElementById('stf-chat-typing');
    if (el) el.remove();
  }

  function setLoadingState(loading) {
    isLoading = loading;
    if (sendBtn) sendBtn.disabled = loading;
    if (inputEl) inputEl.disabled = loading;
    if (startersEl) {
      var chips = startersEl.querySelectorAll('.stf-chat-chip');
      chips.forEach(function (c) {
        c.disabled = loading;
      });
    }
  }

  function renderStarterChips() {
    if (!startersEl || hasUserChatted) return;
    var items = getNextFourStarters();
    startersEl.innerHTML = '';
    items.forEach(function (item) {
      var btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'stf-chat-chip';
      btn.textContent = item.text;
      btn.addEventListener('click', function () {
        submitUserMessage(item.text);
      });
      startersEl.appendChild(btn);
    });
    startersEl.hidden = false;
  }

  function sendToBackend(userText, isRetry) {
    if (isLoading) return;

    if (!isRetry) {
      conversationHistory.push({
        role: 'user',
        parts: [{ text: userText }]
      });
    } else {
      var last = conversationHistory[conversationHistory.length - 1];
      if (!last || last.role !== 'user' || !last.parts || last.parts[0].text !== userText) {
        conversationHistory.push({
          role: 'user',
          parts: [{ text: userText }]
        });
      }
    }

    setLoadingState(true);
    showTypingIndicator();

    fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ messages: conversationHistory })
    })
      .then(function (response) {
        if (!response.ok) {
          throw new Error('Request failed with status ' + response.status);
        }
        return response.json();
      })
      .then(function (data) {
        removeTypingIndicator();
        if (!data || typeof data.reply !== 'string' || !data.reply.trim()) {
          throw new Error('Empty reply from assistant');
        }
        var replyText = data.reply.trim();
        conversationHistory.push({
          role: 'model',
          parts: [{ text: replyText }]
        });
        appendMessageBubble('model', replyText, 'top');
      })
      .catch(function () {
        removeTypingIndicator();
        var last = conversationHistory[conversationHistory.length - 1];
        if (last && last.role === 'user' && last.parts && last.parts[0].text === userText) {
          conversationHistory.pop();
        }
        appendErrorBubble(userText);
      })
      .finally(function () {
        setLoadingState(false);
        if (isOpen && inputEl) {
          inputEl.focus({ preventScroll: true });
        }
      });
  }

  function submitUserMessage(rawText) {
    var text = String(rawText || '').trim();
    if (!text || isLoading) return;

    hasUserChatted = true;
    if (startersEl) {
      startersEl.hidden = true;
    }
    if (resetBtn) {
      resetBtn.hidden = false;
    }

    appendMessageBubble('user', text, 'bottom');
    sendToBackend(text, false);
  }

  function resetChat() {
    if (isLoading) return;
    conversationHistory = [];
    hasUserChatted = false;
    messagesEl.innerHTML = '';
    appendMessageBubble('model', GREETING, 'none');
    messagesEl.appendChild(startersEl);
    renderStarterChips();
    if (resetBtn) {
      resetBtn.hidden = true;
    }
    messagesEl.scrollTop = 0;
  }

  function updateLauncherCompactState() {
    if (!launcherBtn) return;
    var y = window.scrollY;
    if (!isCompact && y > SCROLL_COMPACT_DOWN) {
      isCompact = true;
      launcherBtn.classList.add('is-compact');
    } else if (isCompact && y < SCROLL_EXPAND_UP) {
      isCompact = false;
      launcherBtn.classList.remove('is-compact');
    }
  }

  function openChat() {
    if (isOpen) return;
    isOpen = true;
    panelEl.classList.add('is-open');
    panelEl.setAttribute('aria-hidden', 'false');
    launcherBtn.setAttribute('aria-expanded', 'true');
    document.body.classList.add('stf-chat-open');

    // Rotate starter questions on open/reopen only when visitor has not started chatting
    if (!hasUserChatted) {
      renderStarterChips();
    }

    setTimeout(function () {
      if (inputEl && !inputEl.disabled) {
        inputEl.focus({ preventScroll: true });
      }
      if (!hasUserChatted) {
        messagesEl.scrollTop = 0;
      }
    }, 60);
  }

  function closeChat() {
    if (!isOpen) return;
    isOpen = false;
    panelEl.classList.remove('is-open');
    panelEl.setAttribute('aria-hidden', 'true');
    launcherBtn.setAttribute('aria-expanded', 'false');
    document.body.classList.remove('stf-chat-open');
    launcherBtn.focus({ preventScroll: true });
  }

  function buildWidget() {
    if (document.getElementById('stf-chat-root')) return;

    rootEl = document.createElement('div');
    rootEl.id = 'stf-chat-root';
    rootEl.className = 'stf-chat-root';

    // Launcher Button
    launcherBtn = document.createElement('button');
    launcherBtn.type = 'button';
    launcherBtn.className = 'stf-chat-launcher';
    launcherBtn.setAttribute('aria-label', 'Ask AI');
    launcherBtn.setAttribute('data-tooltip', 'Ask AI');
    launcherBtn.setAttribute('aria-expanded', 'false');
    launcherBtn.setAttribute('aria-controls', 'stf-chat-panel');
    launcherBtn.innerHTML =
      '<svg class="stf-chat-launcher-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '<path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>' +
      '</svg>' +
      '<span class="stf-chat-launcher-label">Ask AI</span>';

    // Chat Panel
    panelEl = document.createElement('section');
    panelEl.id = 'stf-chat-panel';
    panelEl.className = 'stf-chat-panel';
    panelEl.setAttribute('role', 'dialog');
    panelEl.setAttribute('aria-label', 'Second Thought Financial AI Assistant');
    panelEl.setAttribute('aria-hidden', 'true');

    // Header
    var header = document.createElement('div');
    header.className = 'stf-chat-header';
    header.innerHTML =
      '<div class="stf-chat-header-info">' +
      '  <div class="stf-chat-avatar" aria-hidden="true">' +
      '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' +
      '      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path>' +
      '    </svg>' +
      '  </div>' +
      '  <div>' +
      '    <h2 class="stf-chat-title">Second Thought AI</h2>' +
      '    <p class="stf-chat-subtitle">Financial Education Assistant</p>' +
      '  </div>' +
      '</div>' +
      '<div class="stf-chat-header-actions">' +
      '  <button type="button" class="stf-chat-icon-btn" id="stf-chat-reset" aria-label="Start new conversation" title="New chat" hidden>' +
      '    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '      <polyline points="1 4 1 10 7 10"></polyline>' +
      '      <path d="M3.51 15a9 9 0 1 0 2.13-9.36L1 10"></path>' +
      '    </svg>' +
      '  </button>' +
      '  <button type="button" class="stf-chat-icon-btn" id="stf-chat-close" aria-label="Close chat">' +
      '    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
      '      <line x1="18" y1="6" x2="6" y2="18"></line>' +
      '      <line x1="6" y1="6" x2="18" y2="18"></line>' +
      '    </svg>' +
      '  </button>' +
      '</div>';

    // Messages Container
    messagesEl = document.createElement('div');
    messagesEl.className = 'stf-chat-messages';
    messagesEl.setAttribute('aria-live', 'polite');

    // Starter Questions Container
    startersEl = document.createElement('div');
    startersEl.className = 'stf-chat-starters';
    startersEl.setAttribute('aria-label', 'Suggested starter questions');

    // Initial Greeting
    appendMessageBubble('model', GREETING, 'none');
    messagesEl.appendChild(startersEl);

    // Composer + Disclaimer
    var composerWrap = document.createElement('div');
    composerWrap.className = 'stf-chat-composer-wrap';

    formEl = document.createElement('form');
    formEl.className = 'stf-chat-form';
    formEl.setAttribute('autocomplete', 'off');

    inputEl = document.createElement('input');
    inputEl.type = 'text';
    inputEl.className = 'stf-chat-input';
    inputEl.placeholder = 'Ask a money question...';
    inputEl.setAttribute('aria-label', 'Ask a personal finance question');
    inputEl.maxLength = 600;

    sendBtn = document.createElement('button');
    sendBtn.type = 'submit';
    sendBtn.className = 'stf-chat-send';
    sendBtn.textContent = 'Send';

    formEl.appendChild(inputEl);
    formEl.appendChild(sendBtn);

    var disclaimerEl = document.createElement('p');
    disclaimerEl.className = 'stf-chat-disclaimer';
    disclaimerEl.textContent = DISCLAIMER;

    composerWrap.appendChild(formEl);
    composerWrap.appendChild(disclaimerEl);

    panelEl.appendChild(header);
    panelEl.appendChild(messagesEl);
    panelEl.appendChild(composerWrap);

    rootEl.appendChild(panelEl);
    rootEl.appendChild(launcherBtn);
    document.body.appendChild(rootEl);

    resetBtn = document.getElementById('stf-chat-reset');
    closeBtn = document.getElementById('stf-chat-close');

    // Scroll listener for compact circular icon state (> 160px)
    window.addEventListener('scroll', updateLauncherCompactState, { passive: true });
    updateLauncherCompactState();

    // Event Listeners
    launcherBtn.addEventListener('click', function () {
      if (isOpen) {
        closeChat();
      } else {
        openChat();
      }
    });

    closeBtn.addEventListener('click', closeChat);
    resetBtn.addEventListener('click', resetChat);

    formEl.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = inputEl.value;
      if (!val.trim() || isLoading) return;
      inputEl.value = '';
      submitUserMessage(val);
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && isOpen) {
        closeChat();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', buildWidget);
  } else {
    buildWidget();
  }
})();
