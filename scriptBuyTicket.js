// Checkout: buyTicket.html?event=<event id>
const $ = (id) => document.getElementById(id);
const { naira, amount, day, time } = store;
const student = store.currentStudent();
const eventId = new URLSearchParams(window.location.search).get('event');

if (!student) window.location.replace('index.html');
else start(eventManager.getEventById(eventId));

function start(event) {
  if (!event || event.status !== 'active' || eventManager.isPast(event) || !eventManager.ticketsLeft(event)) {
    if (event) {
      $('noEventTitle').textContent = `${event.name} isn’t on sale`;
      $('noEventText').textContent = 'It may have sold out or been taken down.';
    }
    $('noEvent').hidden = false;
    return;
  }
  $('checkout').hidden = false;

  const left = eventManager.ticketsLeft(event);
  const wallet = store.wallet(student.id);
  let quantity = 1;

  $('eventImage').src = event.image;
  $('eventTitle').textContent = event.name;
  $('eventWhen').textContent = `${day(event.date)}, ${time(event.time)}`;
  $('eventLocation').textContent = event.location;
  $('unitPrice').textContent = naira(event.price);
  $('ticketsLeft').textContent = `${left.toLocaleString()} left`;

  // Fill in what we already know
  const last = store.ticketsFor(student.id).slice(-1)[0];
  $('buyerName').value = student.name;
  $('buyerMatricNumber').value = student.id;
  $('buyerEmail').value = student.email;
  $('buyerDepartment').value = last ? last.dept : '';

  const walletRadio = document.querySelector('[name="method"][value="wallet"]');
  const cardRadio = document.querySelector('[name="method"][value="card"]');

  function update() {
    const total = event.price * quantity;
    const short = total - wallet.balance;
    $('qty').textContent = quantity;
    $('summaryQty').textContent = quantity;
    $('totalAmount').textContent = naira(total);
    $('qtyMinus').disabled = quantity === 1;
    $('qtyPlus').disabled = quantity === left;
    $('payBtn').textContent = total ? `Pay ${amount(total)}` : 'Get free ticket';
    $('payWith').hidden = total === 0;
    $('payError').textContent = '';

    const blocked = short > 0 && !wallet.auto;
    walletRadio.disabled = blocked;
    if (blocked && walletRadio.checked) cardRadio.checked = true;
    $('walletNote').textContent = short <= 0 ? `${amount(wallet.balance)} available`
      : wallet.auto ? `Auto top up adds ${amount(short)}`
      : `${amount(wallet.balance)} available, ${amount(short)} short`;
  }

  $('qtyMinus').addEventListener('click', () => { quantity = Math.max(1, quantity - 1); update(); });
  $('qtyPlus').addEventListener('click', () => { quantity = Math.min(left, quantity + 1); update(); });
  update();

  $('checkoutForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!validateForm(e.target)) return;

    setBusy($('payBtn'), event.price ? 'Paying...' : 'Getting ticket...');
    let result;
    try {
      result = store.buy({
        student,
        eventId: event.id,
        quantity,
        method: walletRadio.checked ? 'wallet' : 'card',
        buyer: $('buyerName').value.trim(),
        matric: $('buyerMatricNumber').value.trim(),
        dept: $('buyerDepartment').value.trim(),
        email: $('buyerEmail').value.trim()
      });
    } catch (error) {
      window.logger.error(error);
      result = { error: 'The ticket could not be saved because this browser is out of storage.' };
    }
    if (result.error) {
      setBusy($('payBtn'));
      $('payError').textContent = result.error;
      return;
    }

    const emailed = await sendTicketEmail(result.purchase);
    store.updatePurchase(result.purchase.id, { emailed });
    window.location.replace(`ticket.html?id=${encodeURIComponent(result.purchase.id)}&new=1`);
  });
}

// Works when server.js is running with email set up. On static hosting there is
// no server, so this returns false and the ticket page offers the download instead.
async function sendTicketEmail(purchase) {
  if (!store.settings().emailTickets) return false;
  try {
    const response = await fetch('/api/send-ticket', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...purchase,
        eventWhen: `${day(purchase.eventDate)}, ${time(purchase.eventTime)}`,
        date: store.stamp(purchase.date)
      }),
      signal: AbortSignal.timeout(10000)
    });
    return response.ok && (await response.json()).success === true;
  } catch (error) {
    window.logger.warn('Ticket email not sent:', error);
    return false;
  }
}
