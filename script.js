/* ==========================================================
   Body Scent — script.js (ใช้ร่วมกันทุกหน้า)
   - product.html : #filter-bar, #product-list
   - order.html   : #orderForm, #customerName, #contact, #items, #total, #note
   - admin.html   : #ordersTable tbody
   แต่ละส่วนจะทำงานเฉพาะเมื่อพบ element ของหน้านั้นๆ
   ไม่ใช้ library ภายนอก
   ========================================================== */

(function () {
  'use strict';

  /* ---------- ค่าคงที่ ---------- */
  var PRODUCTS_URL = 'products.json';
  var ORDER_ENDPOINT = 'https://script.google.com/macros/s/AKfycbzPvxLmt3TAdPQo9wdOLQ_XzPSnNPhl9VwbtkspNDuuheVf5dpbtaPb6g0JIhFIFyq4/exec';
  var ORDERS_CSV_URL = 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQWiZWUFTORRUjQ2x16-LxoLdeEZeQFCTy_RjtTJrUuFoFcSBJk-X0nE_n6PkenDM5OdlCurF75MFOo/pub?gid=0&single=true&output=csv';

  var MOODS = [
    { key: 'all', label: 'ทั้งหมด' },
    { key: 'fresh', label: 'Fresh' },
    { key: 'sweet', label: 'Sweet' },
    { key: 'confident', label: 'Confident' },
    { key: 'romance', label: 'Romance' }
  ];

  /* ---------- ตัวช่วยทั่วไป ---------- */
  function $(selector) { return document.querySelector(selector); }

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }

  function formatPrice(value) {
    var n = Number(String(value).replace(/,/g, ''));
    return isNaN(n) ? String(value) : n.toLocaleString('th-TH');
  }

  function moodLabel(key) {
    for (var i = 0; i < MOODS.length; i++) {
      if (MOODS[i].key === key) return MOODS[i].label;
    }
    return key;
  }

  /* ==========================================================
     1) หน้า product.html
     ========================================================== */
  function initProducts() {
    var filterBar = $('#filter-bar');
    var list = $('#product-list');
    if (!filterBar || !list) return;

    var products = [];
    var currentMood = 'all';

    // อ่าน ?mood=xxx (ใช้ได้เฉพาะค่าที่รู้จัก)
    var requested = (new URLSearchParams(window.location.search).get('mood') || '').toLowerCase();
    var valid = MOODS.some(function (m) { return m.key === requested; });
    if (valid) currentMood = requested;

    function renderFilters() {
      filterBar.textContent = '';
      MOODS.forEach(function (m) {
        var btn = el('button', 'filter-btn', m.label);
        btn.type = 'button';
        if (m.key !== 'all') btn.dataset.mood = m.key; // เส้นใต้ปุ่มเป็นสี mood
        var active = m.key === currentMood;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', active ? 'true' : 'false');
        btn.addEventListener('click', function () {
          currentMood = m.key;
          renderFilters();
          renderProducts();
        });
        filterBar.appendChild(btn);
      });
    }

    function buildCard(p) {
      var card = el('article', 'product-card');
      card.dataset.mood = p.mood;

      var media = el('div', 'product-card__media');
      var img = el('img');
      img.src = p.image;
      img.alt = p.name;
      img.loading = 'lazy';
      media.appendChild(img);

      var mood = el('div', 'product-card__mood');
      mood.appendChild(el('span', 'mood-dot'));
      mood.appendChild(el('span', null, moodLabel(p.mood)));

      var name = el('h3', 'product-card__name', p.name);

      var meta = el('div', 'product-card__meta');
      var sizeText = p.size ? p.size : (p.type === 'rollon' ? 'โรลออน' : '');
      meta.appendChild(el('span', 'product-card__size', sizeText));
      meta.appendChild(el('span', 'product-card__price', formatPrice(p.price) + ' บาท'));

      var order = el('a', 'btn btn--sm btn--block', 'สั่งซื้อ');
      order.href = 'order.html?item=' + encodeURIComponent(p.name) +
                   '&price=' + encodeURIComponent(p.price);

      card.appendChild(media);
      card.appendChild(mood);
      card.appendChild(name);
      card.appendChild(meta);
      card.appendChild(order);
      return card;
    }

    function renderProducts() {
      list.textContent = '';
      var shown = products.filter(function (p) {
        return currentMood === 'all' || p.mood === currentMood;
      });
      if (!shown.length) {
        list.appendChild(el('p', 'text-muted', 'ยังไม่มีสินค้าในหมวดนี้'));
        return;
      }
      shown.forEach(function (p) { list.appendChild(buildCard(p)); });
    }

    renderFilters();
    list.appendChild(el('p', 'text-muted', 'กำลังโหลดสินค้า...'));

    fetch(PRODUCTS_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (data) {
        products = Array.isArray(data) ? data : [];
        renderProducts();
      })
      .catch(function (error) {
        console.error(error);
        list.textContent = '';
        list.appendChild(el('p', 'text-muted', 'ไม่สามารถโหลดสินค้าได้ กรุณาลองใหม่อีกครั้ง'));
      });
  }

  /* ==========================================================
     2) หน้า order.html
     ========================================================== */
  function initOrder() {
    var form = $('#orderForm');
    if (!form) return;

    var itemsInput = $('#items');
    var totalInput = $('#total');

    // เติมค่าจาก URL parameter ลงทั้งช่อง items และ total
    var params = new URLSearchParams(window.location.search);
    var item = params.get('item');
    var price = params.get('price');
    if (itemsInput && item) itemsInput.value = item;
    if (totalInput && price) totalInput.value = price;

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (typeof form.reportValidity === 'function' && !form.reportValidity()) return;

      var payload = {
        customerName: $('#customerName').value.trim(),
        contact: $('#contact').value.trim(),
        items: $('#items').value.trim(),
        total: $('#total').value.trim(),
        note: $('#note') ? $('#note').value.trim() : ''
      };

      var submitBtn = form.querySelector('[type="submit"]');
      if (submitBtn) submitBtn.disabled = true; // กันกดซ้ำ

      fetch(ORDER_ENDPOINT, {
        method: 'POST',
        body: JSON.stringify(payload)
      })
      .then(() => { window.location.href = 'thankyou.html'; })
      .catch(error => {
        console.error(error);
        if (submitBtn) submitBtn.disabled = false;
        alert('เกิดข้อผิดพลาด กรุณาลองใหม่อีกครั้ง');
      });
    });
  }

  /* ==========================================================
     3) หน้า admin.html
     ========================================================== */

  // parse CSV เอง: รองรับ "..." , "" (quote ซ้อน), คอมมา/ขึ้นบรรทัดใหม่ในเซลล์, CRLF, BOM
  function parseCSV(text) {
    if (text.charCodeAt(0) === 0xFEFF) text = text.slice(1);
    var rows = [];
    var row = [];
    var field = '';
    var inQuotes = false;

    for (var i = 0; i < text.length; i++) {
      var ch = text[i];
      if (inQuotes) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else { inQuotes = false; }
        } else {
          field += ch;
        }
      } else if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        row.push(field); field = '';
      } else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && text[i + 1] === '\n') i++;
        row.push(field); field = '';
        rows.push(row); row = [];
      } else {
        field += ch;
      }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }

    // ตัดแถวว่างทิ้ง
    return rows.filter(function (r) {
      return r.some(function (c) { return c.trim() !== ''; });
    });
  }

  // แยกส่วนของวันเวลา เช่น 26/11/2026 14:30:00 (คืน null ถ้าอ่านไม่ได้)
  function parseDateParts(str) {
    var m = String(str).trim().match(/^(\d{1,4})[\/\-.](\d{1,2})[\/\-.](\d{1,4})(?:[ T,]+(\d{1,2}):(\d{2})(?::(\d{2}))?)?/);
    if (!m) return null;
    return {
      a: +m[1], b: +m[2], c: +m[3],
      h: +(m[4] || 0), mi: +(m[5] || 0), s: +(m[6] || 0)
    };
  }

  // เรียงล่าสุดขึ้นก่อน
  function sortNewestFirst(dataRows) {
    var parts = dataRows.map(function (r) { return parseDateParts(r[0] || ''); });
    var allParsed = parts.length > 0 && parts.every(function (p) { return p !== null; });

    // ถ้าอ่านวันที่ไม่ได้ ถือว่าแถวใหม่อยู่ท้ายชีต แล้วกลับลำดับ
    if (!allParsed) return dataRows.slice().reverse();

    var yearFirst = parts.every(function (p) { return p.a > 31; });                  // yyyy-mm-dd
    var monthFirst = !yearFirst && parts.some(function (p) { return p.b > 12; });    // mm/dd/yyyy
    // ค่าเริ่มต้น: dd/mm/yyyy

    var keyed = dataRows.map(function (row, idx) {
      var p = parts[idx];
      var y, mo, d;
      if (yearFirst) { y = p.a; mo = p.b; d = p.c; }
      else if (monthFirst) { mo = p.a; d = p.b; y = p.c; }
      else { d = p.a; mo = p.b; y = p.c; }
      if (y > 2400) y -= 543; // ปี พ.ศ.
      return { row: row, idx: idx, time: new Date(y, mo - 1, d, p.h, p.mi, p.s).getTime() };
    });

    keyed.sort(function (x, z) { return (z.time - x.time) || (z.idx - x.idx); });
    return keyed.map(function (k) { return k.row; });
  }

  function initAdmin() {
    var tbody = $('#ordersTable tbody');
    if (!tbody) return;

    var COLS = 6; // วันเวลา, ชื่อลูกค้า, เบอร์โทร/Line, รายการสินค้า, จำนวนเงินรวม, หมายเหตุ

    function message(text) {
      tbody.textContent = '';
      var tr = el('tr');
      var td = el('td', 'text-muted', text);
      td.colSpan = COLS;
      td.style.textAlign = 'center';
      tr.appendChild(td);
      tbody.appendChild(tr);
    }

    message('กำลังโหลดข้อมูล...');

    fetch(ORDERS_CSV_URL)
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.text();
      })
      .then(function (text) {
        var rows = parseCSV(text);
        var dataRows = rows.slice(1); // ข้ามแถวหัวตาราง
        if (!dataRows.length) { message('ยังไม่มีรายการสั่งซื้อ'); return; }

        tbody.textContent = '';
        sortNewestFirst(dataRows).forEach(function (r) {
          var tr = el('tr');
          for (var c = 0; c < COLS; c++) {
            var value = r[c] !== undefined ? r[c] : '';
            if (c === 4 && value !== '') value = formatPrice(value);
            tr.appendChild(el('td', null, value));
          }
          tbody.appendChild(tr);
        });
      })
      .catch(function (error) {
        console.error(error);
        message('ไม่สามารถโหลดข้อมูลได้ กรุณาลองใหม่อีกครั้ง');
      });
  }

  /* ---------- เริ่มทำงาน ---------- */
  function init() {
    initProducts();
    initOrder();
    initAdmin();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
