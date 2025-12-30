(() => {
  const wsProtocol = location.protocol === 'https:' ? 'wss' : 'ws';
  const ws = new WebSocket(`${wsProtocol}://${location.host}`);

  const $messages = document.getElementById('messages');
  const $users = document.getElementById('users');
  const $sendForm = document.getElementById('sendForm');
  const $messageInput = document.getElementById('messageInput');
  const $joinBtn = document.getElementById('joinBtn');
  const $nameInput = document.getElementById('nameInput');
  const $roleSelect = document.getElementById('roleSelect');
  const $locationInput = document.getElementById('locationInput');
  const $intentBtn = document.getElementById('intentBtn');
  const $shortsBtn = document.getElementById('shortsBtn');
  const $shortsSection = document.getElementById('shortsSection');
  const $closeShorts = document.getElementById('closeShorts');
  const $shortsFeed = document.getElementById('shortsFeed');
  const $shortPostForm = document.getElementById('shortPostForm');
  const $shortText = document.getElementById('shortText');

  let me = null;
  let selectedIntents = [];

  function formatTime(ts) {
    const d = new Date(ts);
    return d.toLocaleTimeString();
  }

  function appendMessage(m) {
    const li = document.createElement('li');
    li.className = 'message';
    li.innerHTML = `<span class="meta">${m.senderName} · ${formatTime(m.ts)}</span><div class="text">${escapeHtml(m.text)}</div>`;
    $messages.appendChild(li);
    li.scrollIntoView({ block: 'end' });
  }

  function escapeHtml(s) {
    return s.replace(/[&<>\"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','\"':'&quot;'}[c]));
  }

  ws.addEventListener('open', () => {
    console.log('connected');
  });

  ws.addEventListener('message', (ev) => {
    let msg;
    try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (msg.type === 'ready') return;
    if (msg.type === 'joined') {
      me = msg.user;
      $nameInput.value = me.name;
      $nameInput.disabled = true;
      $joinBtn.disabled = true;
      // restore profile UI
      if (me.profile) {
        $roleSelect.value = me.profile.role || '';
        $locationInput.value = me.profile.location || '';
        selectedIntents = me.profile.intents || [];
        $intentBtn.textContent = selectedIntents.length ? `Intents (${selectedIntents.length})` : 'Intents';
      }
      return;
    }
    if (msg.type === 'history') {
      msg.messages.forEach(appendMessage);
      return;
    }
    if (msg.type === 'message') {
      appendMessage(msg.message);
      return;
    }
    if (msg.type === 'presence') {
      $users.innerHTML = '<h3>Users</h3>' + msg.users.map(u => `<div class="user">${u.name}${u.online ? '' : ' (offline)'}</div>`).join('');
      return;
    }
  });

  $sendForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const text = $messageInput.value.trim();
    if (!text) return;
    const payload = { type: 'message', text, senderName: me ? me.name : $nameInput.value || 'Guest' };
    ws.send(JSON.stringify(payload));
    $messageInput.value = '';
  });

  $joinBtn.addEventListener('click', () => {
    const name = $nameInput.value.trim();
    const role = $roleSelect.value || undefined;
    const location = $locationInput.value.trim() || undefined;
    ws.send(JSON.stringify({ type: 'join', name, role, location, intents: selectedIntents }));
  });

  // simple intent picker (client-side, uses prompt fallback)
  $intentBtn.addEventListener('click', async () => {
    const categories = ['Learning & Skill Building','Career Growth & Mentorship','Startup & Entrepreneurship','Project Collaboration','Networking & Community','Personal Development & Goals'];
    const picked = window.prompt('Choose intents (comma separated) from:\n' + categories.join('\n'), selectedIntents.join(', '));
    if (picked === null) return;
    selectedIntents = picked.split(',').map(s => s.trim()).filter(Boolean);
    $intentBtn.textContent = selectedIntents.length ? `Intents (${selectedIntents.length})` : 'Intents';
  });

  // Shorts UI
  $shortsBtn.addEventListener('click', () => {
    $shortsSection.style.display = 'block';
    ws.send(JSON.stringify({ type: 'shorts_fetch', intents: selectedIntents }));
  });
  $closeShorts.addEventListener('click', () => $shortsSection.style.display = 'none');

  $shortPostForm.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!me) return alert('Join first');
    const text = $shortText.value.trim();
    if (!text) return;
    const fileInput = document.getElementById('shortMedia');
    const file = fileInput && fileInput.files && fileInput.files[0];
    if (file) {
      // upload file first
      const fd = new FormData();
      fd.append('file', file);
      fetch('/api/upload', { method: 'POST', body: fd })
        .then(r => r.json())
        .then(result => {
          const media = result && result.url ? result.url : null;
          ws.send(JSON.stringify({ type: 'short_post', text, media, intents: selectedIntents }));
          $shortText.value = '';
          fileInput.value = '';
        })
        .catch(err => {
          alert('Upload failed');
          console.error(err);
        });
    } else {
      ws.send(JSON.stringify({ type: 'short_post', text, intents: selectedIntents }));
      $shortText.value = '';
    }
  });

  // handle incoming shorts
  ws.addEventListener('message', (ev) => {
    let msg; try { msg = JSON.parse(ev.data); } catch (e) { return; }
    if (msg.type === 'shorts_feed') {
      $shortsFeed.innerHTML = '';
      msg.feed.forEach(s => renderShort(s));
    }
    if (msg.type === 'short_added') {
      renderShort(msg.short, true);
    }
  });

  function renderShort(s, prepend = false) {
    const el = document.createElement('div');
    el.className = 'short';
    el.innerHTML = `<div class="s-meta">${s.userId} · ${new Date(s.ts).toLocaleString()}</div><div class="s-text">${escapeHtml(s.text)}</div>`;
    if (s.media) {
      const ext = s.media.split('.').pop().toLowerCase();
      if (['jpg','jpeg','png','gif','webp'].includes(ext)) {
        const img = document.createElement('img');
        img.src = s.media;
        img.style.maxWidth = '100%';
        img.style.marginTop = '8px';
        el.appendChild(img);
      } else if (['mp4','webm','ogg'].includes(ext)) {
        const vid = document.createElement('video');
        vid.src = s.media;
        vid.controls = true;
        vid.style.maxWidth = '100%';
        vid.style.marginTop = '8px';
        el.appendChild(vid);
      } else {
        const a = document.createElement('a');
        a.href = s.media; a.textContent = 'Attachment'; a.target = '_blank';
        el.appendChild(a);
      }
    }
    if (prepend) $shortsFeed.prepend(el); else $shortsFeed.appendChild(el);
  }

  // basic reconnection handling
  window.addEventListener('beforeunload', () => {
    try { ws.close(); } catch (e) {}
  });
})();
