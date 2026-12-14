(function () {
  'use strict';

  var cfg = window.SITE_CONFIG;
  if (!cfg) {
    console.warn('SITE_CONFIG is not defined');
    return;
  }

  var icon = window.icon || function () { return ''; };

  function get(obj, path) {
    if (!obj || !path) return '';
    return path.split('.').reduce(function (acc, key) {
      return acc != null ? acc[key] : undefined;
    }, obj);
  }

  function esc(val) {
    return String(val == null ? '' : val)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function fmtPrice(num) {
    var n = Number(num) || 0;
    return n.toLocaleString('ru-RU').replace(/\s/g, '\u00A0') + '\u00A0₽';
  }

  function pluralizeRu(n, one, few, many) {
    var abs = Math.abs(Math.trunc(Number(n) || 0));
    var mod100 = abs % 100;
    var mod10 = abs % 10;
    if (mod100 >= 11 && mod100 <= 14) return many;
    if (mod10 === 1) return one;
    if (mod10 >= 2 && mod10 <= 4) return few;
    return many;
  }

  function roundTo(val, step) {
    var s = Number(step) || 500;
    return Math.round(val / s) * s;
  }

  function waLink(text) {
    var phone = String(get(cfg, 'contacts.whatsapp') || '').replace(/\D/g, '');
    var msg = text != null ? text : (get(cfg, 'messages.default') || '');
    return 'https://wa.me/' + phone + '?text=' + encodeURIComponent(msg);
  }

  function tgLink() {
    var handle = String(get(cfg, 'contacts.telegram') || '').replace(/^@/, '');
    return 'https://t.me/' + handle;
  }

  function telLink() {
    var digits = String(get(cfg, 'contacts.phone') || '').replace(/\D/g, '');
    if (digits.length === 11 && digits[0] === '8') {
      digits = '7' + digits.slice(1);
    }
    return 'tel:+' + digits;
  }

  function specRow(label, value) {
    return (
      '<div class="spec-row">' +
        '<span class="spec-label">' + esc(label) + '</span>' +
        '<span class="spec-leader" aria-hidden="true"></span>' +
        '<span class="spec-value">' + esc(value) + '</span>' +
      '</div>'
    );
  }

  function safeRun(name, fn) {
    try {
      fn();
    } catch (err) {
      console.warn('Section render error [' + name + ']:', err);
    }
  }

  function hydrateIcons() {
    var nodes = document.querySelectorAll('[data-icon]');
    nodes.forEach(function (el) {
      var name = el.getAttribute('data-icon');
      var size = parseInt(el.getAttribute('data-icon-size'), 10) || 18;
      var cls = el.getAttribute('data-icon-cls') || '';
      el.innerHTML = icon(name, size, cls);
    });
  }

  function bindText() {
    var nodes = document.querySelectorAll('[data-c]');
    nodes.forEach(function (el) {
      var val = get(cfg, el.getAttribute('data-c'));
      if (val !== undefined && val !== null) {
        el.textContent = String(val);
      }
    });

    var yearEl = document.querySelector('[data-year]');
    if (yearEl) {
      yearEl.textContent = String(new Date().getFullYear());
    }

    var reviewsWord = pluralizeRu(get(cfg, 'yandex.reviewsCount'), 'отзыв', 'отзыва', 'отзывов');
    document.querySelectorAll('[data-reviews-word]').forEach(function (el) {
      el.textContent = reviewsWord;
    });
  }

  function bindLinks() {
    var map = {
      whatsapp: waLink(get(cfg, 'messages.default')),
      telegram: tgLink(),
      phone: telLink(),
      yandex: get(cfg, 'yandex.orgUrl') || '#',
      reviews: get(cfg, 'yandex.reviewsUrl') || get(cfg, 'yandex.orgUrl') || '#'
    };

    document.querySelectorAll('[data-link]').forEach(function (el) {
      var key = el.getAttribute('data-link');
      if (map[key]) {
        el.setAttribute('href', map[key]);
      }
    });
  }

  function bindMediaFallback(imgEl, boxEl, label) {
    if (!imgEl || !boxEl) return;
    function clearEmpty() {
      boxEl.classList.remove('is-empty');
      boxEl.querySelectorAll('.media-fallback-icon, .media-fallback-label').forEach(function (el) {
        el.remove();
      });
    }
    function markEmpty() {
      boxEl.classList.add('is-empty');
      if (!boxEl.querySelector('.media-fallback-label')) {
        boxEl.insertAdjacentHTML(
          'beforeend',
          '<span class="media-fallback-icon">' + icon('camera', 24) + '</span>' +
          '<span class="media-fallback-label">' + esc(label || 'Фото бокса') + '</span>'
        );
      }
    }
    imgEl.addEventListener('load', clearEmpty);
    imgEl.addEventListener('error', markEmpty, { once: true });
    var isLazy = imgEl.getAttribute('loading') === 'lazy';
    if (!isLazy && imgEl.complete && imgEl.naturalWidth === 0) {
      markEmpty();
    }
  }

  function bindHeroMedia() {
    var img = document.querySelector('[data-hero-img]');
    var box = document.querySelector('[data-hero-media]');
    if (!img || !box) return;
    var src = get(cfg, 'hero.image');
    var wide = get(cfg, 'hero.imageWide');
    var alt = get(cfg, 'hero.imageAlt') || get(cfg, 'brand.name');
    var srcEl = document.querySelector('[data-hero-wide]');
    if (srcEl) {
      if (wide) srcEl.setAttribute('srcset', wide);
      else srcEl.remove();
    }
    if (src) img.setAttribute('src', src);
    if (alt) img.setAttribute('alt', alt);
    bindMediaFallback(img, box, get(cfg, 'brand.name'));
  }

  function renderFacts() {
    var list = document.querySelector('[data-list="facts"]');
    var items = get(cfg, 'hero.facts');
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      list.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (f) {
      return (
        '<li class="fact-item">' +
          '<span class="fact-icon">' + icon(f.icon || 'check', 18) + '</span>' +
          '<div>' +
            '<div class="fact-value">' + esc(f.value) + '</div>' +
            '<div class="fact-label">' + esc(f.label) + '</div>' +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  function renderServices() {
    var list = document.querySelector('[data-list="services"]');
    var section = document.getElementById('services');
    var items = cfg.services;
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    var prefix = get(cfg, 'messages.servicePrefix') || '';
    list.innerHTML = items.map(function (s) {
      var features = Array.isArray(s.features) ? s.features.map(function (feat) {
        return '<li>' + icon('check', 16) + '<span>' + esc(feat) + '</span></li>';
      }).join('') : '';
      var href = waLink(prefix + s.title);
      return (
        '<article class="line-card service-card">' +
          '<div class="service-head">' +
            '<h3 class="service-title">' + esc(s.title) + '</h3>' +
            (s.popular ? '<span class="service-tag">Популярно</span>' : '') +
          '</div>' +
          '<p class="service-desc">' + esc(s.description) + '</p>' +
          (features ? '<ul class="service-features">' + features + '</ul>' : '') +
          '<div class="service-foot">' +
            '<div class="spec-list">' +
              specRow('Цена', 'от\u00A0' + fmtPrice(s.priceFrom)) +
              specRow('Срок', s.duration) +
            '</div>' +
            '<a class="btn btn--secondary-dark btn--full" href="' + esc(href) + '" target="_blank" rel="noopener noreferrer">' +
              '<span>Уточнить цену</span>' +
            '</a>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderWorks() {
    var list = document.querySelector('[data-list="works"]');
    var section = document.getElementById('works');
    var items = cfg.works;
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (w) {
      return (
        '<article class="work-card">' +
          '<div class="media work-media">' +
            '<img src="' + esc(w.image) + '" alt="' + esc(w.alt || w.title) + '" width="1200" height="900" loading="lazy" decoding="async">' +
          '</div>' +
          '<div class="work-body">' +
            '<h3 class="work-title">' + esc(w.title) + '</h3>' +
            '<p class="work-service">' + esc(w.service) + '</p>' +
            '<p class="work-desc">' + esc(w.description) + '</p>' +
            '<div class="work-specs spec-list">' +
              specRow('Срок', w.duration) +
              specRow('Стоимость', fmtPrice(w.price)) +
            '</div>' +
          '</div>' +
        '</article>'
      );
    }).join('');

    list.querySelectorAll('.work-card').forEach(function (card, idx) {
      var img = card.querySelector('img');
      var box = card.querySelector('.work-media');
      var item = items[idx];
      bindMediaFallback(img, box, item ? item.title : 'Кейс');
    });
  }

  function renderAdvantages() {
    var list = document.querySelector('[data-list="advantages"]');
    var section = document.getElementById('why');
    var items = cfg.advantages;
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (a) {
      return (
        '<article class="line-card adv-card">' +
          '<div class="adv-icon">' + icon(a.icon || 'check', 22) + '</div>' +
          '<h3 class="adv-title">' + esc(a.title) + '</h3>' +
          '<p class="adv-text">' + esc(a.text) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function renderStars(count, size) {
    var out = '';
    var n = Math.max(1, Math.min(5, Math.round(Number(count) || 5)));
    for (var i = 0; i < n; i++) {
      out += icon('star', size || 16, 'icon--rating is-filled');
    }
    return out;
  }

  function renderReviews() {
    var starsSummary = document.querySelector('[data-rating-stars]');
    if (starsSummary) {
      starsSummary.innerHTML = renderStars(5, 16);
    }

    var list = document.querySelector('[data-list="reviews"]');
    var section = document.getElementById('reviews');
    var items = cfg.reviews;
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (r) {
      return (
        '<article class="line-card review-card">' +
          '<div class="review-top">' +
            '<div class="reviews-stars" aria-label="Оценка ' + esc(r.rating) + ' из 5">' + renderStars(r.rating, 14) + '</div>' +
            '<span class="review-source">Яндекс Карты</span>' +
          '</div>' +
          '<p class="review-text">' + esc(r.text) + '</p>' +
          '<div class="review-meta">' +
            '<span class="review-author">' + esc(r.name) + '</span>' +
            '<span class="review-sub">' + esc(r.service) + ' · ' + esc(r.date) + '</span>' +
          '</div>' +
        '</article>'
      );
    }).join('');
  }

  function renderFaq() {
    var list = document.querySelector('[data-list="faq"]');
    var section = document.getElementById('faq');
    var items = cfg.faq;
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (item, idx) {
      return (
        '<details class="faq-item"' + (idx === 0 ? ' open' : '') + '>' +
          '<summary class="faq-summary">' +
            '<span>' + esc(item.q) + '</span>' +
            icon('chevron-down', 18, 'faq-chevron') +
          '</summary>' +
          '<p class="faq-answer">' + esc(item.a) + '</p>' +
        '</details>'
      );
    }).join('');
  }

  function renderHours() {
    var list = document.querySelector('[data-list="hours"]');
    var items = get(cfg, 'contacts.hours');
    if (!list || !Array.isArray(items)) return;
    list.innerHTML = items.map(function (h) {
      return (
        '<div class="hours-row">' +
          '<span class="hours-days">' + esc(h.days) + '</span>' +
          '<span class="hours-time">' + esc(h.time) + '</span>' +
        '</div>'
      );
    }).join('');
  }

  function initQuiz() {
    var root = document.querySelector('[data-quiz]');
    var section = document.getElementById('quiz');
    var quizCfg = cfg.quiz;
    var services = cfg.services;
    if (!root) return;
    if (!quizCfg || !Array.isArray(quizCfg.classes) || !quizCfg.classes.length || !Array.isArray(services) || !services.length) {
      if (section) section.hidden = true;
      return;
    }

    var state = {
      step: 1,
      classId: null,
      serviceId: null,
      extraIds: []
    };

    function getClass() {
      return quizCfg.classes.find(function (c) { return c.id === state.classId; }) || null;
    }

    function getService() {
      return services.find(function (s) { return s.id === state.serviceId; }) || null;
    }

    function getExtras() {
      var extras = Array.isArray(quizCfg.extras) ? quizCfg.extras : [];
      return extras.filter(function (e) { return state.extraIds.indexOf(e.id) !== -1; });
    }

    function calcResult() {
      var cls = getClass();
      var srv = getService();
      var extras = getExtras();
      var k = cls ? Number(cls.k) || 1 : 1;
      var extrasSum = extras.reduce(function (sum, e) { return sum + (Number(e.price) || 0); }, 0);
      var step = quizCfg.roundTo || 500;
      var min = roundTo((Number(srv.priceFrom) || 0) * k + extrasSum, step);
      var max = roundTo((Number(srv.priceTo) || 0) * k + extrasSum, step);
      var rangeText = fmtPrice(min).replace('\u00A0₽', '') + ' – ' + fmtPrice(max);
      var extrasText = extras.length ? extras.map(function (e) { return e.label; }).join(', ') : 'Без доп. работ';

      var lines = [
        'Здравствуйте! Расчёт с сайта ' + (get(cfg, 'brand.name') || '') + ':',
        'Авто: ' + (cls ? cls.label : ''),
        'Услуга: ' + (srv ? srv.title : ''),
        'Доп. работы: ' + extrasText,
        'Ориентир: ' + rangeText,
        'Подскажите, когда можно приехать на осмотр?'
      ];

      return {
        cls: cls,
        srv: srv,
        extrasText: extrasText,
        rangeText: rangeText,
        message: lines.join('\n')
      };
    }

    function copyText(text) {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        return navigator.clipboard.writeText(text).catch(function () {
          fallbackCopy(text);
        });
      }
      fallbackCopy(text);
      return Promise.resolve();
    }

    function fallbackCopy(text) {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try { document.execCommand('copy'); } catch (e) {}
      document.body.removeChild(ta);
    }

    function focusStepHeading() {
      var heading = root.querySelector('.quiz-step-title');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        heading.focus({ preventScroll: true });
      }
      var rect = root.getBoundingClientRect();
      if (rect.top < 80) {
        root.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    }

    function render(shouldFocus) {
      var progress = state.step / 4;
      var stepLabels = {
        1: 'Класс автомобиля',
        2: 'Основная услуга',
        3: 'Дополнительные работы',
        4: 'Ориентировочный расчёт'
      };

      var bodyHtml = '';

      if (state.step === 1) {
        bodyHtml =
          '<h3 class="quiz-step-title">Выберите класс автомобиля</h3>' +
          '<p class="quiz-step-hint">От габаритов кузова зависит расход материалов и время работы</p>' +
          '<div class="quiz-options" role="radiogroup" aria-label="Класс автомобиля">' +
            quizCfg.classes.map(function (c) {
              var sel = state.classId === c.id;
              return (
                '<label class="quiz-option' + (sel ? ' is-selected' : '') + '">' +
                  '<input type="radio" name="quiz-class" value="' + esc(c.id) + '"' + (sel ? ' checked' : '') + '>' +
                  '<span class="quiz-option-text">' +
                    '<span class="quiz-option-label">' + esc(c.label) + '</span>' +
                    '<span class="quiz-option-sub">' + esc(c.hint) + '</span>' +
                  '</span>' +
                  '<span class="quiz-check-box" aria-hidden="true">' + icon('check', 12) + '</span>' +
                '</label>'
              );
            }).join('') +
          '</div>' +
          '<div class="quiz-nav">' +
            '<span></span>' +
            '<button type="button" class="btn btn--primary" data-quiz-next' + (state.classId ? '' : ' disabled') + '>' +
              '<span>Далее</span>' + icon('arrow-right', 16) +
            '</button>' +
          '</div>';
      } else if (state.step === 2) {
        bodyHtml =
          '<h3 class="quiz-step-title">Какая услуга интересует</h3>' +
          '<p class="quiz-step-hint">Выберите основное направление — дополнительные опции добавим на следующем шаге</p>' +
          '<div class="quiz-options" role="radiogroup" aria-label="Основная услуга">' +
            services.map(function (s) {
              var sel = state.serviceId === s.id;
              return (
                '<label class="quiz-option' + (sel ? ' is-selected' : '') + '">' +
                  '<input type="radio" name="quiz-service" value="' + esc(s.id) + '"' + (sel ? ' checked' : '') + '>' +
                  '<span class="quiz-option-text">' +
                    '<span class="quiz-option-label">' + esc(s.title) + '</span>' +
                    '<span class="quiz-option-sub">от\u00A0' + esc(fmtPrice(s.priceFrom)) + ' · ' + esc(s.duration) + '</span>' +
                  '</span>' +
                  '<span class="quiz-check-box" aria-hidden="true">' + icon('check', 12) + '</span>' +
                '</label>'
              );
            }).join('') +
          '</div>' +
          '<div class="quiz-nav">' +
            '<button type="button" class="btn btn--ghost-dark" data-quiz-back>' +
              icon('arrow-left', 16) + '<span>Назад</span>' +
            '</button>' +
            '<button type="button" class="btn btn--primary" data-quiz-next' + (state.serviceId ? '' : ' disabled') + '>' +
              '<span>Далее</span>' + icon('arrow-right', 16) +
            '</button>' +
          '</div>';
      } else if (state.step === 3) {
        var extras = Array.isArray(quizCfg.extras) ? quizCfg.extras : [];
        var nextLabel = state.extraIds.length ? 'Показать расчёт' : 'Пропустить';
        bodyHtml =
          '<h3 class="quiz-step-title">Добавить дополнительные работы</h3>' +
          '<p class="quiz-step-hint">Необязательный шаг — можно пропустить или выбрать несколько позиций</p>' +
          '<div class="quiz-options" role="group" aria-label="Дополнительные работы">' +
            extras.map(function (e) {
              var sel = state.extraIds.indexOf(e.id) !== -1;
              return (
                '<label class="quiz-option' + (sel ? ' is-selected' : '') + '">' +
                  '<input type="checkbox" name="quiz-extra" value="' + esc(e.id) + '"' + (sel ? ' checked' : '') + '>' +
                  '<span class="quiz-option-text">' +
                    '<span class="quiz-option-label">' + esc(e.label) + '</span>' +
                    '<span class="quiz-option-sub">+' + esc(fmtPrice(e.price)) + '</span>' +
                  '</span>' +
                  '<span class="quiz-check-box quiz-check-box--square" aria-hidden="true">' + icon('check', 12) + '</span>' +
                '</label>'
              );
            }).join('') +
          '</div>' +
          '<div class="quiz-nav">' +
            '<button type="button" class="btn btn--ghost-dark" data-quiz-back>' +
              icon('arrow-left', 16) + '<span>Назад</span>' +
            '</button>' +
            '<button type="button" class="btn btn--primary" data-quiz-next>' +
              '<span>' + esc(nextLabel) + '</span>' + icon('arrow-right', 16) +
            '</button>' +
          '</div>';
      } else {
        var res = calcResult();
        var waHref = waLink(res.message);
        bodyHtml =
          '<h3 class="quiz-step-title">Предварительный расчёт готов</h3>' +
          '<div class="quiz-result-grid" aria-live="polite">' +
            '<div>' +
              '<div class="spec-list">' +
                specRow('Авто', res.cls ? res.cls.label : '') +
                specRow('Услуга', res.srv ? res.srv.title : '') +
                specRow('Доп. работы', res.extrasText) +
              '</div>' +
            '</div>' +
            '<div class="quiz-price-box">' +
              '<p class="quiz-price-caption">Ориентировочная стоимость</p>' +
              '<div class="quiz-price-range">' + esc(res.rangeText) + '</div>' +
              '<p class="quiz-price-note">' + esc(quizCfg.note || '') + '</p>' +
              '<div class="quiz-result-actions">' +
                '<button type="button" class="btn btn--primary btn--full" data-quiz-tg>' +
                  icon('telegram', 18) + '<span>Отправить расчёт в Telegram</span>' +
                '</button>' +
                '<a class="btn btn--secondary-dark btn--full" data-quiz-wa href="' + esc(waHref) + '" target="_blank" rel="noopener noreferrer">' +
                  icon('whatsapp', 18) + '<span>Отправить в WhatsApp</span>' +
                '</a>' +
              '</div>' +
              '<div class="quiz-toast" data-quiz-toast hidden>Текст расчёта скопирован — вставьте его в чат</div>' +
            '</div>' +
          '</div>' +
          '<div class="quiz-nav">' +
            '<button type="button" class="btn btn--ghost-dark" data-quiz-back>' +
              icon('arrow-left', 16) + '<span>Назад</span>' +
            '</button>' +
            '<button type="button" class="btn btn--ghost-dark" data-quiz-reset>' +
              icon('rotate-ccw', 16) + '<span>Пересчитать</span>' +
            '</button>' +
          '</div>';
      }

      root.innerHTML =
        '<div class="quiz-progress-head">' +
          '<span>Шаг ' + state.step + ' из 4</span>' +
          '<span>' + esc(stepLabels[state.step]) + '</span>' +
        '</div>' +
        '<div class="quiz-progress-track" aria-hidden="true">' +
          '<div class="quiz-progress-fill" style="transform: scaleX(' + progress + ')"></div>' +
        '</div>' +
        bodyHtml;

      bindEvents();
      if (shouldFocus) {
        focusStepHeading();
      }
    }

    function bindEvents() {
      root.querySelectorAll('input[name="quiz-class"]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          state.classId = inp.value;
          render(false);
        });
      });

      root.querySelectorAll('input[name="quiz-service"]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          state.serviceId = inp.value;
          render(false);
        });
      });

      root.querySelectorAll('input[name="quiz-extra"]').forEach(function (inp) {
        inp.addEventListener('change', function () {
          var val = inp.value;
          var idx = state.extraIds.indexOf(val);
          if (inp.checked && idx === -1) {
            state.extraIds.push(val);
          } else if (!inp.checked && idx !== -1) {
            state.extraIds.splice(idx, 1);
          }
          render(false);
        });
      });

      var nextBtn = root.querySelector('[data-quiz-next]');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          if (state.step === 1 && !state.classId) return;
          if (state.step === 2 && !state.serviceId) return;
          if (state.step < 4) {
            state.step += 1;
            render(true);
          }
        });
      }

      var backBtn = root.querySelector('[data-quiz-back]');
      if (backBtn) {
        backBtn.addEventListener('click', function () {
          if (state.step > 1) {
            state.step -= 1;
            render(true);
          }
        });
      }

      var resetBtn = root.querySelector('[data-quiz-reset]');
      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          state.step = 1;
          state.classId = null;
          state.serviceId = null;
          state.extraIds = [];
          render(true);
        });
      }

      var tgBtn = root.querySelector('[data-quiz-tg]');
      if (tgBtn) {
        tgBtn.addEventListener('click', function () {
          var res = calcResult();
          var toast = root.querySelector('[data-quiz-toast]');
          copyText(res.message).then(function () {
            if (toast) toast.hidden = false;
            window.open(tgLink(), '_blank', 'noopener,noreferrer');
          });
        });
      }
    }

    render(false);
  }

  function initMapLazy() {
    var box = document.querySelector('[data-map]');
    var mapCfg = get(cfg, 'yandex.map');
    if (!box || !mapCfg) return;

    function mount() {
      if (box.getAttribute('data-loaded')) return;
      box.setAttribute('data-loaded', '1');
      var src = mapCfg.widgetUrl;
      if (!src && mapCfg.lat != null && mapCfg.lon != null) {
        var z = mapCfg.zoom || 16;
        src = 'https://yandex.ru/map-widget/v1/?ll=' + encodeURIComponent(mapCfg.lon + ',' + mapCfg.lat) +
              '&z=' + encodeURIComponent(z) +
              '&pt=' + encodeURIComponent(mapCfg.lon + ',' + mapCfg.lat + ',pm2rdm');
      }
      if (!src) return;
      var iframe = document.createElement('iframe');
      iframe.src = src;
      iframe.loading = 'lazy';
      iframe.title = 'Карта проезда — ' + (get(cfg, 'brand.name') || '');
      iframe.setAttribute('referrerpolicy', 'no-referrer-when-downgrade');
      box.appendChild(iframe);
    }

    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            mount();
            io.disconnect();
          }
        });
      }, { rootMargin: '200px 0px' });
      io.observe(box);
    } else {
      mount();
    }
  }

  function initStickyCta() {
    var bar = document.querySelector('[data-sticky-cta]');
    var heroCta = document.getElementById('hero-cta');
    var contacts = document.getElementById('contacts');
    if (!bar || !heroCta || !('IntersectionObserver' in window)) return;

    var heroVisible = true;
    var contactsVisible = false;

    function sync() {
      var show = !heroVisible && !contactsVisible;
      bar.classList.toggle('is-visible', show);
    }

    var heroObserver = new IntersectionObserver(function (entries) {
      heroVisible = entries[0].isIntersecting;
      sync();
    }, { threshold: 0.1 });
    heroObserver.observe(heroCta);

    if (contacts) {
      var contactsObserver = new IntersectionObserver(function (entries) {
        contactsVisible = entries[0].isIntersecting;
        sync();
      }, { threshold: 0.15 });
      contactsObserver.observe(contacts);
    }
  }

  function injectJsonLd() {
    var hours = (get(cfg, 'contacts.hours') || []).map(function (h) {
      return h.days + ' ' + h.time;
    }).join(', ');

    var data = {
      '@context': 'https://schema.org',
      '@type': 'AutoRepair',
      name: get(cfg, 'brand.name'),
      description: get(cfg, 'seo.description'),
      url: get(cfg, 'seo.siteUrl'),
      telephone: get(cfg, 'contacts.phone'),
      address: {
        '@type': 'PostalAddress',
        addressLocality: get(cfg, 'brand.locality') || get(cfg, 'brand.city'),
        addressRegion: get(cfg, 'brand.region'),
        streetAddress: get(cfg, 'contacts.address'),
        addressCountry: 'RU'
      },
      openingHours: hours
    };

    var lat = get(cfg, 'yandex.map.lat');
    var lon = get(cfg, 'yandex.map.lon');
    if (lat != null && lon != null) {
      data.geo = { '@type': 'GeoCoordinates', latitude: lat, longitude: lon };
    }

    var rating = get(cfg, 'yandex.rating');
    var count = get(cfg, 'yandex.reviewsCount');
    var ratingsCount = get(cfg, 'yandex.ratingsCount');
    if (rating && count) {
      data.aggregateRating = {
        '@type': 'AggregateRating',
        ratingValue: rating,
        reviewCount: count,
        bestRating: 5
      };
      if (ratingsCount) {
        data.aggregateRating.ratingCount = ratingsCount;
      }
    }

    var script = document.createElement('script');
    script.type = 'application/ld+json';
    script.textContent = JSON.stringify(data);
    document.head.appendChild(script);
  }

  function renderProblems() {
    var list = document.querySelector('[data-list="problems"]');
    var section = document.getElementById('problems');
    var items = get(cfg, 'problems.items');
    if (!list) return;
    if (!Array.isArray(items) || !items.length) {
      if (section) section.hidden = true;
      return;
    }
    list.innerHTML = items.map(function (item) {
      return (
        '<article class="line-card problem-card">' +
          '<div class="line-icon">' + icon(item.icon || 'alert-triangle', 22) + '</div>' +
          '<h3 class="card-title">' + esc(item.title) + '</h3>' +
          '<p class="card-text">' + esc(item.text) + '</p>' +
        '</article>'
      );
    }).join('');
  }

  function renderProcess() {
    var list = document.querySelector('[data-list="process"]');
    var section = document.getElementById('process');
    var steps = get(cfg, 'process.steps');
    if (!list) return;
    if (!Array.isArray(steps) || !steps.length) {
      if (section) section.hidden = true;
      return;
    }
    var img = document.querySelector('[data-process-img]');
    var box = document.querySelector('[data-process-media]');
    var imgSrc = get(cfg, 'process.image');
    var imgAlt = get(cfg, 'process.imageAlt') || get(cfg, 'brand.name');
    if (img) {
      if (imgSrc) img.setAttribute('src', imgSrc);
      if (imgAlt) img.setAttribute('alt', imgAlt);
      bindMediaFallback(img, box, get(cfg, 'brand.name'));
    }
    list.innerHTML = steps.map(function (step, idx) {
      var num = String(idx + 1).padStart(2, '0');
      return (
        '<li class="process-step">' +
          '<span class="process-num tabular">' + esc(num) + '</span>' +
          '<div>' +
            '<h3 class="card-title">' + esc(step.title) + '</h3>' +
            '<p class="card-text">' + esc(step.text) + '</p>' +
          '</div>' +
        '</li>'
      );
    }).join('');
  }

  function renderCtaBanner() {
    var section = document.getElementById('cta');
    if (section && !cfg.ctaBanner) {
      section.hidden = true;
    }
  }

  function initWorksCarousel() {
    var track = document.querySelector('.works-track');
    var prevBtn = document.querySelector('[data-works-prev]');
    var nextBtn = document.querySelector('[data-works-next]');
    if (!track || !prevBtn || !nextBtn) return;

    function syncButtons() {
      prevBtn.disabled = track.scrollLeft <= 2;
      nextBtn.disabled = track.scrollLeft + track.clientWidth >= track.scrollWidth - 2;
    }

    prevBtn.addEventListener('click', function () {
      track.scrollBy({ left: -Math.round(track.clientWidth * 0.9), behavior: 'smooth' });
    });

    nextBtn.addEventListener('click', function () {
      track.scrollBy({ left: Math.round(track.clientWidth * 0.9), behavior: 'smooth' });
    });

    track.addEventListener('scroll', syncButtons, { passive: true });
    window.addEventListener('resize', syncButtons, { passive: true });
    syncButtons();
  }

  safeRun('icons', hydrateIcons);
  safeRun('text', bindText);
  safeRun('links', bindLinks);
  safeRun('hero-media', bindHeroMedia);
  safeRun('facts', renderFacts);
  safeRun('services', renderServices);
  safeRun('works', renderWorks);
  safeRun('advantages', renderAdvantages);
  safeRun('reviews', renderReviews);
  safeRun('faq', renderFaq);
  safeRun('hours', renderHours);
  safeRun('problems', renderProblems);
  safeRun('process', renderProcess);
  safeRun('cta-banner', renderCtaBanner);
  safeRun('works-carousel', initWorksCarousel);
  safeRun('quiz', initQuiz);
  safeRun('map', initMapLazy);
  safeRun('sticky-cta', initStickyCta);
  safeRun('json-ld', injectJsonLd);
})();
