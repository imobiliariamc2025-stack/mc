/* ==============================
 * Configurações globais
 * ============================== */
const WEBHOOK_URL = 'https://example.com/webhook-kommo'; // Substituir pela URL real do webhook
const WHATSAPP_NUMBER = '5598985990200';
const RATE_LIMIT_MS = 30 * 1000;
const LAST_SUBMIT_KEY = 'mc-last-submit-at';
const UTM_STORAGE_KEY = 'mc-utm-tracking';

function initFloatingWhatsApp() {
  const floatButton = document.getElementById('whatsappFloat');
  if (!floatButton) return;

  const text = encodeURIComponent(
    'Olá, acabei de visitar o site da Mc Consultoria Imobiliária e gostaria de mais informações sobre imóveis.'
  );
  floatButton.href = `https://wa.me/${WHATSAPP_NUMBER}?text=${text}`;
}


/* ==============================
 * Navegação mobile
 * ============================== */
const navToggle = document.querySelector('.nav-toggle');
const navLinks = document.querySelector('.nav-links');

if (navToggle && navLinks) {
  navToggle.addEventListener('click', () => {
    const expanded = navToggle.getAttribute('aria-expanded') === 'true';
    navToggle.setAttribute('aria-expanded', String(!expanded));
    navLinks.classList.toggle('open');
  });

  navLinks.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      navToggle.setAttribute('aria-expanded', 'false');
      navLinks.classList.remove('open');
    });
  });
}

/* ==============================
 * Carrossel de empreendimentos
 * ============================== */
const carousel = document.getElementById('carousel');
const nextBtn = document.getElementById('next');
const prevBtn = document.getElementById('prev');

if (carousel && nextBtn && prevBtn) {
  const scrollAmount = () => Math.max(280, carousel.clientWidth * 0.92);

  nextBtn.addEventListener('click', () => {
    carousel.scrollBy({ left: scrollAmount(), behavior: 'smooth' });
  });

  prevBtn.addEventListener('click', () => {
    carousel.scrollBy({ left: -scrollAmount(), behavior: 'smooth' });
  });
}

/* ==============================
 * Tracking UTM + origem
 * ============================== */
const leadForm = document.getElementById('leadForm');
const leadFeedback = document.getElementById('leadFeedback');
const leadSubmitBtn = document.getElementById('leadSubmitBtn');

const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'];

function readUtmFromUrl() {
  const params = new URLSearchParams(window.location.search);
  return UTM_KEYS.reduce((acc, key) => {
    acc[key] = params.get(key) || '';
    return acc;
  }, {});
}

function persistUtmData() {
  const urlUtm = readUtmFromUrl();
  const saved = JSON.parse(localStorage.getItem(UTM_STORAGE_KEY) || '{}');

  const merged = {
    ...saved,
    ...Object.fromEntries(Object.entries(urlUtm).filter(([, value]) => value))
  };

  localStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(merged));
  return merged;
}

function fillTrackingFields(form) {
  const utmData = persistUtmData();

  UTM_KEYS.forEach((key) => {
    const input = form.querySelector(`#${key}`);
    if (input) input.value = utmData[key] || '';
  });

  const pageUrlInput = form.querySelector('#page_url');
  const referrerInput = form.querySelector('#referrer');
  const timestampInput = form.querySelector('#timestamp');

  if (pageUrlInput) pageUrlInput.value = window.location.href;
  if (referrerInput) referrerInput.value = document.referrer || 'direto';
  if (timestampInput) timestampInput.value = new Date().toISOString();
}

/* ==============================
 * Utilitários de validação
 * ============================== */
function isRateLimited() {
  const lastSubmit = Number(localStorage.getItem(LAST_SUBMIT_KEY) || 0);
  return Date.now() - lastSubmit < RATE_LIMIT_MS;
}

function validatePhone(phoneValue) {
  const numeric = phoneValue.replace(/\D/g, '');
  // Aceita formatos BR com 10 a 13 dígitos (com/sem DDI)
  return numeric.length >= 10 && numeric.length <= 13;
}

function setFeedback(message, type) {
  if (!leadFeedback) return;
  leadFeedback.textContent = message;
  leadFeedback.classList.remove('success', 'error');
  leadFeedback.classList.add(type);
}

function setSubmitLoading(isLoading) {
  if (!leadSubmitBtn) return;

  if (isLoading) {
    leadSubmitBtn.classList.add('is-loading');
    leadSubmitBtn.textContent = 'Enviando...';
    leadSubmitBtn.disabled = true;
  } else {
    leadSubmitBtn.classList.remove('is-loading');
    leadSubmitBtn.textContent = 'Simular financiamento';
    leadSubmitBtn.disabled = false;
  }
}

function buildPayload(data) {
  return {
    name: data.nome?.trim() || '',
    phone: data.telefone?.trim() || '',
    family_income: data.renda || '',
    income_proof: data.comprovacao || '',
    property_type: data.tipo || '',
    location: data.localizacao?.trim() || '',
    utm_source: data.utm_source || '',
    utm_medium: data.utm_medium || '',
    utm_campaign: data.utm_campaign || '',
    utm_content: data.utm_content || '',
    utm_term: data.utm_term || '',
    page_url: data.page_url || window.location.href,
    referrer: data.referrer || document.referrer || 'direto',
    timestamp: data.timestamp || new Date().toISOString(),
    lead_source: 'website'
  };
}

async function sendLeadToWebhook(payload) {
  const response = await fetch(WEBHOOK_URL, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    throw new Error('Webhook retornou erro.');
  }

  return response;
}

function openWhatsAppAutomation() {
  const text = encodeURIComponent(
    'Olá, acabei de preencher a simulação de financiamento no site e gostaria de receber mais informações.'
  );
  window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${text}`, '_blank', 'noopener,noreferrer');
}

/* ==============================
 * Captura de lead (principal)
 * ============================== */
if (leadForm) {
  fillTrackingFields(leadForm);

  leadForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    fillTrackingFields(leadForm);

    if (!leadForm.checkValidity()) {
      setFeedback('Por favor, preencha todos os campos obrigatórios.', 'error');
      leadForm.reportValidity();
      return;
    }

    const formData = new FormData(leadForm);
    const lead = Object.fromEntries(formData.entries());

    // Anti-spam 1: honeypot preenchido
    if ((lead.website || '').trim() !== '') {
      setFeedback('Não foi possível validar o envio.', 'error');
      return;
    }

    // Anti-spam 2: limite de envio
    if (isRateLimited()) {
      setFeedback('Aguarde alguns segundos antes de enviar novamente.', 'error');
      return;
    }

    // Anti-spam 3: validações básicas anti-bot
    if (!lead.nome?.trim() || !lead.telefone?.trim()) {
      setFeedback('Nome e telefone são obrigatórios.', 'error');
      return;
    }

    if (!validatePhone(lead.telefone)) {
      setFeedback('Informe um telefone/WhatsApp válido com DDD.', 'error');
      return;
    }

    const payload = buildPayload(lead);

    try {
      setSubmitLoading(true);
      await sendLeadToWebhook(payload);

      localStorage.setItem(LAST_SUBMIT_KEY, String(Date.now()));
      localStorage.setItem('mc-last-lead', JSON.stringify(payload));

      setFeedback('Simulação enviada com sucesso! Vamos te chamar no WhatsApp.', 'success');
      leadForm.reset();
      fillTrackingFields(leadForm);
      openWhatsAppAutomation();
    } catch (error) {
      setFeedback('Não foi possível enviar agora. Tente novamente em instantes.', 'error');
      console.error('Erro ao enviar lead:', error);
    } finally {
      setSubmitLoading(false);
    }
  });
}

/* ==============================
 * Busca de imóveis com filtros
 * ============================== */
const searchForm = document.getElementById('searchForm');
const resultCards = Array.from(document.querySelectorAll('.result-card'));
const resultsCount = document.getElementById('resultsCount');

const applyFilters = () => {
  if (!searchForm || !resultsCount) return;

  const formData = new FormData(searchForm);
  const city = formData.get('cidade');
  const neighborhood = formData.get('bairro');
  const maxPrice = formData.get('preco');
  const type = formData.get('tipoBusca');
  const bedrooms = formData.get('quartos');

  let visible = 0;

  resultCards.forEach((card) => {
    const matchCity = !city || card.dataset.city === city;
    const matchNeighborhood = !neighborhood || card.dataset.neighborhood === neighborhood;

    let matchPrice = true;
    if (maxPrice) {
      const cap = Number(maxPrice);
      const propertyPrice = Number(card.dataset.price);
      matchPrice = cap === 999999999 ? propertyPrice > 700000 : propertyPrice <= cap;
    }

    const matchType = !type || card.dataset.type === type;
    const matchBedrooms = !bedrooms || Number(card.dataset.bedrooms) >= Number(bedrooms);

    const visibleCard = matchCity && matchNeighborhood && matchPrice && matchType && matchBedrooms;
    card.style.display = visibleCard ? 'grid' : 'none';
    if (visibleCard) visible += 1;
  });

  resultsCount.textContent = `${visible} imóvel${visible === 1 ? '' : 'is'} encontrado${visible === 1 ? '' : 's'}.`;
};

if (searchForm) {
  searchForm.addEventListener('submit', (event) => {
    event.preventDefault();
    applyFilters();
  });

  searchForm.addEventListener('change', applyFilters);
}

initFloatingWhatsApp();

/* ==============================
 * Ano dinâmico no rodapé
 * ============================== */
const year = document.getElementById('year');
if (year) year.textContent = new Date().getFullYear();
