(() => {
  const api = window.EvidenceApi;
  const list = document.querySelector('[data-page5-login-records]');
  const toggle = document.querySelector('[data-page5-login-toggle]');
  const status = document.querySelector('[data-page5-account-status]');
  const date = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', dateStyle:'medium', timeStyle:'short'});
  const day = new Intl.DateTimeFormat('ko-KR', {timeZone:'Asia/Seoul', dateStyle:'medium'});
  let requestVersion = 0;
  let logins = [];
  let auditUnavailable = false;

  function fill(name, value) {
    document.querySelectorAll('[data-page5-account-' + name + ']').forEach(node => { node.textContent = value; });
  }

  function format(value, formatter) {
    const time = new Date(value);
    return value && Number.isFinite(time.getTime()) ? formatter.format(time) : '기록 없음';
  }

  function renderLogins() {
    const expanded = toggle.getAttribute('aria-expanded') === 'true';
    list.replaceChildren();
    if (!logins.length) {
      const empty = document.createElement('li');
      empty.textContent = auditUnavailable ? '로그인 기록을 불러올 수 없습니다.' : '저장된 로그인 기록이 없습니다.';
      list.append(empty);
    }
    for (const event of (expanded ? logins : logins.slice(0, 3))) {
      const line = document.createElement('li');
      const icon = document.createElement('img');
      icon.src = 'assets/brand/p5-login-device.svg';
      icon.alt = '';
      icon.width = 15;
      icon.height = 15;
      const text = document.createElement('div');
      const label = document.createElement('strong');
      label.textContent = '서버 로그인';
      const time = document.createElement('time');
      time.dateTime = event.createdAt;
      time.textContent = format(event.createdAt, date);
      text.append(label, time);
      line.append(icon, text);
      list.append(line);
    }
    toggle.hidden = logins.length <= 3;
    toggle.textContent = expanded ? '접기' : '전체 보기 ›';
  }

  async function load() {
    const version = ++requestVersion;
    try {
      const user = await api.profile();
      if (version !== requestVersion) return;
      if (!user) {
        status.textContent = '로그인하면 계정 정보와 기록을 확인할 수 있습니다.';
        status.hidden = false;
        fill('name','시연 계정');
        renderLogins();
        return;
      }
      status.hidden = true;
      fill('name',user.name);
      fill('avatar',Array.from(user.name)[0] || '—');
      fill('email',user.email);
      fill('created',format(user.createdAt, day));
      const [records, reports, audit] = await Promise.allSettled([
        api.list('all'),
        api.request('/api/reports').then(response => response.json()),
        api.request('/api/audit').then(response => response.json()),
      ]);
      if (version !== requestVersion) return;
      if (records.status === 'fulfilled') {
        fill('evidence', records.value.filter(record => record.access?.isOwner !== false).length + '건');
        fill('shared', records.value.filter(record => record.access?.isOwner === false).length + '건');
      }
      fill('reports', reports.status === 'fulfilled' && Array.isArray(reports.value) ? reports.value.length + '건' : '확인 불가');
      auditUnavailable = audit.status !== 'fulfilled' || !Array.isArray(audit.value);
      logins = auditUnavailable ? [] : audit.value.filter(item => item.action === 'login');
      renderLogins();
    } catch (error) {
      if (version !== requestVersion) return;
      status.textContent = error.message || '계정 정보를 불러오지 못했습니다.';
      status.hidden = false;
    }
  }
  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
    renderLogins();
  });
  window.addEventListener('pageshow', event => { if (event.persisted) load(); });
  load();
})();
