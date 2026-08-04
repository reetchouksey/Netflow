/**
 * NetFlow Standalone AI Assistant ("Seed Bot") Controller
 */

const NetFlowAssistant = (function () {

  let isOpened = false;
  const messages = [
    { sender: 'bot', text: 'Hello! I am Seed Bot, your NetFlow AI Assistant. How can I assist you with your workflows, forms, or requests today?' }
  ];

  const quickPrompts = [
    'Explain approval workflow',
    'Show overdue requests',
    'Create vacation request form',
    'Analyze SLA breaches'
  ];

  function toggleWidget() {
    isOpened = !isOpened;
    const widget = document.getElementById('assistant-window');
    if (widget) {
      if (isOpened) {
        widget.classList.remove('hidden');
        widget.classList.add('animate-scale-in');
        renderMessages();
      } else {
        widget.classList.add('hidden');
      }
    }
  }

  function renderMessages() {
    const listContainer = document.getElementById('assistant-messages');
    if (!listContainer) return;

    let html = '';
    messages.forEach(msg => {
      if (msg.sender === 'bot') {
        html += `
          <div class="flex items-start gap-2.5 mb-3.5">
            <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">
              🤖
            </div>
            <div class="max-w-[80%] bg-slate-100 dark:bg-slate-800 text-slate-800 dark:text-slate-100 text-xs p-3 rounded-2xl rounded-tl-sm shadow-sm leading-relaxed">
              ${msg.text}
            </div>
          </div>
        `;
      } else {
        html += `
          <div class="flex items-end justify-end gap-2.5 mb-3.5">
            <div class="max-w-[80%] bg-brand-500 text-white text-xs p-3 rounded-2xl rounded-br-sm shadow-sm leading-relaxed">
              ${msg.text}
            </div>
          </div>
        `;
      }
    });

    listContainer.innerHTML = html;
    listContainer.scrollTop = listContainer.scrollHeight;
  }

  function sendUserMessage(text) {
    if (!text || !text.trim()) return;
    const query = text.trim();
    messages.push({ sender: 'user', text: query });
    renderMessages();

    // Clear input
    const input = document.getElementById('assistant-input');
    if (input) input.value = '';

    // Show typing indicator
    const listContainer = document.getElementById('assistant-messages');
    if (listContainer) {
      const typingHtml = `
        <div id="typing-indicator" class="flex items-start gap-2.5 mb-3.5">
          <div class="w-8 h-8 rounded-xl bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center text-white text-xs font-bold shrink-0 shadow-sm">🤖</div>
          <div class="bg-slate-100 dark:bg-slate-800 text-slate-400 text-xs px-3 py-2 rounded-2xl rounded-tl-sm animate-pulse">
            Seed Bot is thinking...
          </div>
        </div>
      `;
      listContainer.insertAdjacentHTML('beforeend', typingHtml);
      listContainer.scrollTop = listContainer.scrollHeight;
    }

    // Process answer
    setTimeout(() => {
      const typing = document.getElementById('typing-indicator');
      if (typing) typing.remove();

      let reply = "I've processed your inquiry. You can manage or monitor this directly from your NetFlow dashboard tab.";
      const lower = query.toLowerCase();

      if (lower.includes('approval') || lower.includes('workflow')) {
        reply = "NetFlow workflows use sequential or parallel approval routing. You can set conditional branching based on department or budget caps in the Visual Workflow Builder.";
      } else if (lower.includes('overdue')) {
        reply = "Currently, there is 1 overdue request (REQ-1045) in the system. An automated SLA alert notification has been dispatched to the assigned manager.";
      } else if (lower.includes('form') || lower.includes('vacation')) {
        reply = "You can easily build custom forms using our Drag-and-Drop Form Builder under the 'Forms' section, complete with rating scales, file uploads, and conditional logic.";
      } else if (lower.includes('sla') || lower.includes('breach')) {
        reply = "Your organization on-time SLA completion rate is 98% with only 1 SLA breach recorded over the past 30 days.";
      }

      messages.push({ sender: 'bot', text: reply });
      renderMessages();
    }, 700);
  }

  function init() {
    const triggerBtn = document.getElementById('assistant-trigger');
    const closeBtn = document.getElementById('assistant-close');
    const sendBtn = document.getElementById('assistant-send');
    const input = document.getElementById('assistant-input');

    if (triggerBtn) triggerBtn.addEventListener('click', toggleWidget);
    if (closeBtn) closeBtn.addEventListener('click', toggleWidget);
    if (sendBtn) {
      sendBtn.addEventListener('click', () => {
        if (input) sendUserMessage(input.value);
      });
    }
    if (input) {
      input.addEventListener('keydown', (e) => {
        if (e.key === 'Enter') sendUserMessage(input.value);
      });
    }

    // Attach quick prompt chips
    const chipsContainer = document.getElementById('assistant-chips');
    if (chipsContainer) {
      let chipsHtml = '';
      quickPrompts.forEach(p => {
        chipsHtml += `<button class="chip-btn text-[11px] bg-slate-100 dark:bg-slate-800 hover:bg-brand-50 hover:text-brand-500 dark:hover:bg-slate-700 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-lg transition-colors text-left" data-prompt="${p}">${p}</button>`;
      });
      chipsContainer.innerHTML = chipsHtml;

      chipsContainer.querySelectorAll('.chip-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          sendUserMessage(btn.getAttribute('data-prompt'));
        });
      });
    }
  }

  return {
    init: init,
    toggleWidget: toggleWidget
  };

})();
