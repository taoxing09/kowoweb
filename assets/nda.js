(() => {
  const dialog = document.querySelector('[data-nda-dialog]');
  if (!dialog || typeof dialog.showModal !== 'function' || !window.KowoNdaApi) return;

  const language = document.documentElement.lang === 'en' ? 'en' : 'fr';
  const timeFormat = new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' });
  const copy = language === 'en' ? {
    sending: 'Sending your verification code…',
    verifying: 'Checking your verification code…',
    signing: 'Recording your signature…',
    checking: 'Checking the status of your request…',
    unavailable: 'The service is temporarily unavailable. Try again or contact KOWO by email.',
    deliveryUnknown: 'The response did not arrive. Check your signature status before trying again.',
    invalidDetails: 'Check the contact details and try again.',
    invalidCode: 'The code is incorrect. Check your email and try again.',
    expired: 'This request or download link has expired. Start a new request or contact KOWO.',
    limited: 'Too many requests. Wait a few minutes before trying again.',
    updated: 'The agreement has changed. Read the updated version before signing.',
    changedDocument: 'The requested document was updated. Start a new request to review the current agreement.',
    consentRequired: 'Read the agreement and tick the box to sign.',
    expiry: 'Download links valid until'
  } : {
    sending: 'Envoi de votre code de vérification…',
    verifying: 'Vérification de votre code…',
    signing: 'Enregistrement de votre signature…',
    checking: 'Vérification de l’état de votre demande…',
    unavailable: 'Le service est temporairement indisponible. Réessayez ou contactez KOWO par e-mail.',
    deliveryUnknown: 'La réponse n’est pas arrivée. Vérifiez l’état de votre signature avant de réessayer.',
    invalidDetails: 'Vérifiez vos coordonnées, puis réessayez.',
    invalidCode: 'Le code est incorrect. Vérifiez votre e-mail et réessayez.',
    expired: 'Cette demande ou ce lien de téléchargement a expiré. Recommencez ou contactez KOWO.',
    limited: 'Trop de demandes. Patientez quelques minutes avant de réessayer.',
    updated: 'L’accord a changé. Lisez la version actualisée avant de signer.',
    changedDocument: 'Le dossier demandé a été actualisé. Recommencez pour consulter l’accord correspondant.',
    consentRequired: 'Lisez l’accord et cochez la case pour le signer.',
    expiry: 'Liens de téléchargement valables jusqu’au'
  };
  const errorMessages = {
    invalid_code: copy.invalidCode,
    invalid_details: copy.invalidDetails,
    consent_required: copy.consentRequired,
    rate_limited: copy.limited
  };

  const detailsForm = dialog.querySelector('[data-nda-form]');
  const codeForm = dialog.querySelector('[data-nda-verification]');
  const signForm = dialog.querySelector('[data-nda-signing]');
  const complete = dialog.querySelector('[data-nda-complete]');
  const pending = dialog.querySelector('[data-nda-pending]');
  const stages = { details: detailsForm, code: codeForm, sign: signForm, pending, complete };
  const status = dialog.querySelector('[data-nda-status]');
  const checkButton = dialog.querySelector('[data-nda-check]');
  const resetButton = dialog.querySelector('[data-nda-reset]');
  const agreementLink = dialog.querySelector('[data-nda-agreement-link]');
  const agreementFrame = dialog.querySelector('[data-nda-agreement-frame]');
  const documentLink = dialog.querySelector('[data-nda-document]');
  const copyLink = dialog.querySelector('[data-nda-copy]');
  const sessions = new Map();
  let active;
  let agreementBlob;

  function storageKey(resource) {
    return `kowo.nda.native.${resource}.${language}`;
  }

  function remember(resource, sessionId) {
    if (sessionId) sessions.set(resource, sessionId);
    else sessions.delete(resource);
    try {
      const key = storageKey(resource);
      if (sessionId) sessionStorage.setItem(key, sessionId);
      else sessionStorage.removeItem(key);
    } catch { /* The active tab can still use the in-memory session. */ }
  }

  function storedSession(resource) {
    try {
      return sessions.get(resource) ?? sessionStorage.getItem(storageKey(resource));
    } catch {
      return sessions.get(resource);
    }
  }

  function current(flow) {
    return active === flow && dialog.open;
  }

  function announce(message) {
    if (status.textContent !== message) status.textContent = message;
  }

  const request = window.KowoNdaApi.request;

  function clearAgreement() {
    if (agreementBlob) URL.revokeObjectURL(agreementBlob);
    agreementBlob = null;
  }

  async function download(flow, route, filename) {
    if (!current(flow) || !flow.sessionId) return;
    await run(flow, language === 'fr' ? 'Préparation du fichier…' : 'Preparing your file…', async () => {
      const blob = await request(route, { sessionId:flow.sessionId }, flow.controller.signal, true);
      if (!current(flow)) return;
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href=url; link.download=filename;
      document.body.append(link); link.click(); link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 60000);
      announce('');
    });
  }

  function showStage(flow, name) {
    flow.stage = name;
    for (const [key, element] of Object.entries(stages)) element.hidden = name !== key;
    checkButton.hidden = !flow.sessionId || name === 'complete';
    resetButton.hidden = !['expired','code','recover'].includes(name);
    if (name !== 'sign') {
      agreementFrame.removeAttribute('src');
      agreementLink.removeAttribute('href');
      clearAgreement();
      signForm.reset();
    }
    if (name !== 'complete') {
      copyLink.hidden = true;
    }
    const heading = stages[name]?.querySelector('h3') ?? dialog.querySelector('#nda-title');
    heading.focus();
  }

  function endSession(flow, message = copy.expired) {
    clearTimeout(flow.timer);
    remember(flow.resource, null);
    flow.sessionId = null;
    showStage(flow, 'expired');
    announce(message);
    resetButton.focus();
  }

  async function renderVerified(flow, result) {
    if (!/^[a-f0-9]{64}$/.test(result.version ?? '') || typeof result.consentText !== 'string' || !result.consentText.trim()) throw new Error('Incomplete agreement');
    const blob = await request('agreement', {sessionId:flow.sessionId}, flow.controller.signal, true);
    if (!current(flow)) return;
    if (blob.type !== 'application/pdf') throw new Error('Unexpected agreement format');
    clearAgreement();
    agreementBlob=URL.createObjectURL(blob);
    flow.version=result.version;
    signForm.reset();
    signForm.querySelector('[data-nda-consent]').textContent=result.consentText;
    agreementLink.href=agreementBlob;
    agreementFrame.src=agreementBlob;
    showStage(flow,'sign');
    announce('');
  }

  function renderCompleted(flow, result) {
    const expiresAt = Date.parse(result.expiresAt);
    if (!Number.isFinite(expiresAt) || expiresAt <= Date.now()) { endSession(flow); return; }
    complete.querySelector('[data-nda-expiry]').textContent = `${copy.expiry} ${timeFormat.format(expiresAt)}.`;
    showStage(flow,'complete'); copyLink.hidden=false;
    announce('');
    clearTimeout(flow.timer);
    flow.timer=setTimeout(()=>{if(current(flow))endSession(flow);},expiresAt-Date.now());
  }

  async function renderStatus(flow, result) {
    switch (result.status) {
      case 'pending': showStage(flow,'code'); announce(''); break;
      case 'verified': await renderVerified(flow,result); break;
      case 'awaiting_approval': showStage(flow,'pending'); pending.querySelector('[data-nda-pending-copy]').hidden=!result.copyAvailable; announce(''); break;
      case 'completed': renderCompleted(flow,result); break;
      case 'rejected':
        endSession(flow,language==='fr'?'KOWO n’a pas donné suite à cette demande.':'KOWO has declined this request.'); break;
      case 'expired': endSession(flow); break;
      default: throw new Error('Unexpected NDA status');
    }
  }

  async function run(flow, message, operation, onError) {
    if (!current(flow) || flow.busy) return;
    flow.busy = true;
    for (const button of dialog.querySelectorAll('button[type="submit"], [data-nda-check], [data-nda-reset]')) {
      button.disabled = true;
    }
    announce(message);
    try {
      await operation();
    } catch (error) {
      if (!current(flow)) return;
      if (error.status === 404 || error.status === 410) {
        endSession(flow);
      } else if (onError) {
        onError(error);
      } else {
        announce(errorMessages[error.code] ?? copy.unavailable);
      }
    } finally {
      flow.busy = false;
      if (current(flow)) {
        for (const button of dialog.querySelectorAll('button[type="submit"], [data-nda-check], [data-nda-reset]')) {
          button.disabled = false;
        }
      }
    }
  }

  async function checkStatus(flow) {
    if (!flow?.sessionId) return;
    await run(flow, copy.checking, async () => {
      const result = await request('status', { sessionId: flow.sessionId }, flow.controller.signal);
      if (current(flow)) await renderStatus(flow, result);
    });
  }

  detailsForm.addEventListener('submit', event => {
    event.preventDefault();
    const flow = active;
    if (!flow || flow.sessionId) return;
    run(flow, copy.sending, async () => {
      const fields = [...new FormData(detailsForm)].map(([key, value]) => [key, value.trim()]);
      const result = await request('start', { ...Object.fromEntries(fields), resource: flow.resource, language }, flow.controller.signal);
      if (!current(flow)) return;
      if (typeof result.sessionId !== 'string' || !/^[A-Za-z0-9_-]{43}$/.test(result.sessionId)) {
        throw new Error('Invalid session');
      }
      flow.sessionId = result.sessionId;
      remember(flow.resource, result.sessionId);
      detailsForm.reset();
      showStage(flow, 'code');
      announce(result.delivery==='sent'?'':(language==='fr'?'Envoi en attente. Vérifiez votre messagerie dans quelques instants.':'Email delivery is pending. Check your inbox shortly.'));
    });
  });

  codeForm.addEventListener('submit', event => {
    event.preventDefault();
    const flow = active;
    if (!flow?.sessionId || flow.stage !== 'code') return;
    run(flow, copy.verifying, async () => {
      const result = await request('verify', { sessionId: flow.sessionId, code: codeForm.elements.code.value }, flow.controller.signal);
      if (!current(flow)) return;
      if (!['verified','awaiting_approval','completed','rejected'].includes(result.status)) throw new Error('Code verification incomplete');
      codeForm.reset();
      await renderStatus(flow, result);
    });
  });

  signForm.addEventListener('submit', event => {
    event.preventDefault();
    const flow = active;
    if (!flow?.sessionId || flow.stage !== 'sign' || !signForm.elements.accept.checked) return;
    run(flow, copy.signing, async () => {
      const result = await request('sign', { sessionId: flow.sessionId, version: flow.version, accept: true }, flow.controller.signal);
      if (!current(flow)) return;
      if (!['awaiting_approval','completed','rejected'].includes(result.status)) throw new Error('Signature not confirmed');
      await renderStatus(flow, result);
    }, error => {
      if (error.code === 'resource_changed') {
        endSession(flow, copy.changedDocument);
        return;
      }
      if (error.status === 409 || error.status === 403 || !error.status || error.status >= 500) {
        showStage(flow, 'recover');
        announce(error.status === 409 ? copy.updated : copy.deliveryUnknown);
        return;
      }
      announce(errorMessages[error.code] ?? copy.unavailable);
    });
  });

  const filenames={'compliance-pack':'KOWO-Compliance.pdf','payment-infrastructure':'KOWO-Payment.pptx','partnership-brief':'KOWO-Partnership.pptx'};
  documentLink.addEventListener('click',event=>{event.preventDefault();if(active)download(active,'document',filenames[active.resource]);});
  copyLink.addEventListener('click',event=>{event.preventDefault();if(active)download(active,'copy','KOWO-NDA-signature.pdf');});
  pending.querySelector('[data-nda-pending-copy]').addEventListener('click',()=>{if(active)download(active,'copy','KOWO-NDA-signature.pdf');});
  checkButton.addEventListener('click', () => checkStatus(active));
  resetButton.addEventListener('click', () => {
    if (!active || active.busy) return;
    remember(active.resource, null);
    active.sessionId = null;
    active.version = null;
    detailsForm.reset();
    codeForm.reset();
    showStage(active, 'details');
    announce('');
    detailsForm.elements.name.focus();
  });

  document.querySelectorAll('button[data-nda-resource]').forEach(button => {
    button.addEventListener('click', () => {
      if (active || dialog.open || button.hidden) return;
      const card = button.closest('article');
      const resource = button.dataset.ndaResource;
      const flow = { resource, sessionId: storedSession(resource), controller: new AbortController(), button };
      active = flow;
      dialog.querySelector('[data-nda-resource-name]').textContent = card.querySelector('h3').textContent;
      dialog.querySelector('[data-nda-contact]').href = card.querySelector('a[data-nda-manual]').href;
      dialog.showModal();
      document.body.classList.add('nda-dialog-open');
      showStage(flow, flow.sessionId ? 'recover' : 'details');
      if (flow.sessionId) checkStatus(flow);
    });
  });

  dialog.querySelector('[data-nda-close]').addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    const flow = active;
    active = null;
    if (!flow) return;
    flow.controller.abort();
    clearTimeout(flow.timer);
    detailsForm.reset();
    codeForm.reset();
    announce('');
    showStage(flow, 'details');
    document.body.classList.remove('nda-dialog-open');
    flow.button.focus();
  });

  const receipt = /^#access=([A-Za-z0-9_-]{43})$/.exec(location.hash);
  if(receipt) history.replaceState(null,'',location.pathname+location.search);
  request('availability').then(async result => {
    if (result.enabled !== true) return;
    document.querySelectorAll('[data-nda-manual]').forEach(element => { element.hidden = true; });
    document.querySelectorAll('[data-nda-online]').forEach(element => { element.hidden = false; });
    if(receipt) {
      try {
        const result = await request('status',{sessionId:receipt[1]});
        if(!Object.hasOwn(filenames,result.resource)) throw Error('Invalid resource');
        remember(result.resource,receipt[1]);
        document.querySelector(`button[data-nda-resource="${result.resource}"]`).click();
      } catch {
        const note=document.createElement('p'); note.setAttribute('role','status');
        note.textContent=language==='fr'?'Ce lien est indisponible ou expiré. Contactez KOWO pour un nouvel accès.':'This link is unavailable or expired. Contact KOWO for new access.';
        document.querySelector('main').prepend(note);
      }
    }
  }).catch(() => { /* Keep the email request path available. */ });
})();
