// Ticket page: ticket.html?id=<order id>
const $ = (id) => document.getElementById(id);
const { esc, naira, day, time } = store;
const student = store.currentStudent();
const params = new URLSearchParams(window.location.search);

if (!student) window.location.replace('index.html');
else renderTicket(store.ticketById(params.get('id'), student.id));

function renderTicket(t) {
  if (!t) {
    $('ticketDisplay').innerHTML = '<div class="card empty" style="margin-bottom:24px"><h3>We can’t find that ticket</h3><p>Tickets are kept in the browser you bought them in.</p><a class="btn btn-primary" href="dashboard.html#tickets">My tickets</a></div>';
    $('downloadTicketBtn').hidden = true;
    return;
  }

  const people = t.quantity === 1 ? 'Admits 1' : `Admits ${t.quantity}`;
  $('ticketDisplay').innerHTML = `
    <article class="ticket">
      <div class="ticket-main">
        <h2>${esc(t.title)}</h2>
        <ul>
          <li class="with-icon">${icon('calendar')}${day(t.eventDate, { weekday: 'long', day: 'numeric', month: 'long' })}, ${time(t.eventTime)}</li>
          <li class="with-icon">${icon('pin')}${esc(t.location)}</li>
        </ul>
        <dl class="ticket-people">
          <div><dt>Name</dt><dd>${esc(t.buyer)}</dd></div>
          <div><dt>Matric number</dt><dd>${esc(t.matric)}</dd></div>
          <div><dt>Department</dt><dd>${esc(t.dept)}</dd></div>
          <div><dt>Email</dt><dd>${esc(t.email)}</dd></div>
        </dl>
      </div>
      <div class="ticket-stub">
        <p><span class="small muted">Order</span><br><span class="ticket-code">${esc(t.id)}</span></p>
        <p><strong>${people}</strong><br><span class="muted">${naira(t.total)}</span></p>
      </div>
    </article>`;

  if (params.has('new')) {
    $('ticketStatus').textContent = t.emailed
      ? `You’re in. We emailed a copy to ${t.email}.`
      : 'You’re in. No email was sent, so download your ticket and show it at the entrance.';
  } else {
    $('ticketStatus').textContent = 'Show this at the entrance.';
  }

  $('downloadTicketBtn').addEventListener('click', () => downloadTicket(t, people));
}

// Draws the ticket as a PNG, which opens on any phone
async function downloadTicket(t, people) {
  await Promise.all(['700 64px Gabarito', '400 30px "Reddit Sans"', '700 30px "Reddit Sans"'].map((f) => document.fonts.load(f, 'A₦')));

  const W = 1200, H = 640, STUB = 860;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');

  c.fillStyle = '#4338ca';
  c.beginPath();
  c.roundRect(0, 0, W, H, 40);
  c.fill();
  c.fillStyle = '#ffffff';
  c.beginPath();
  c.roundRect(24, 24, W - 48, H - 48, 24);
  c.fill();

  c.strokeStyle = '#7f8399';
  c.lineWidth = 3;
  c.setLineDash([12, 12]);
  c.beginPath();
  c.moveTo(STUB, 60);
  c.lineTo(STUB, H - 60);
  c.stroke();
  c.fillStyle = '#4338ca';
  [24, H - 24].forEach((y) => { c.beginPath(); c.arc(STUB, y, 28, 0, 7); c.fill(); });

  // Shrinks long text so it never runs past the tear line
  const text = (value, x, y, size, { weight = 400, color = '#17182b', family = '"Reddit Sans"', max = STUB - 128 } = {}) => {
    do { c.font = `${weight} ${size}px ${family}`; } while (c.measureText(value).width > max && --size > 16);
    c.fillStyle = color;
    c.fillText(value, x, y);
  };
  const muted = '#55586e';
  const half = { max: 330 };

  text('UniTickets', 72, 104, 30, { weight: 700, family: 'Gabarito', color: '#4338ca' });
  text(t.title, 72, 196, 64, { weight: 700, family: 'Gabarito' });
  text(`${day(t.eventDate, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}, ${time(t.eventTime)}`, 72, 256, 32);
  text(t.location, 72, 302, 32);
  [['Name', t.buyer, 72, 400], ['Matric number', t.matric, 460, 400], ['Department', t.dept, 72, 510], ['Email', t.email, 460, 510]].forEach(([label, value, x, y]) => {
    text(label, x, y, 24, { color: muted, ...half });
    text(value, x, y + 38, 30, { weight: 700, ...half });
  });
  const stub = { max: 250 };
  text('Order', STUB + 48, 250, 24, { color: muted, ...stub });
  text(t.id, STUB + 48, 292, 36, { weight: 700, ...stub });
  text(people, STUB + 48, 372, 36, { weight: 700, ...stub });
  text(naira(t.total), STUB + 48, 414, 30, { color: muted, ...stub });

  canvas.toBlob((blob) => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `UniTickets ${t.title.replace(/[^\w ]+/g, '').replace(/ +/g, ' ')} ${t.id}.png`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }, 'image/png');
}
