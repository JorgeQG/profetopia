-- Pago, estados, vencimiento y programa de lanzamiento.
begin;

do $$
declare
  carolina constant uuid := '22222222-0000-4000-8000-000000000001';
  ignacio constant uuid := '22222222-0000-4000-8000-000000000002';
  camila_user constant uuid := '11111111-0000-4000-8000-000000000001';
  matias_user constant uuid := '11111111-0000-4000-8000-000000000002';
  sofia constant uuid := '33333333-0000-4000-8000-000000000002';
  ignacio_l constant uuid := '33333333-0000-4000-8000-000000000003';
  mat constant uuid := '55555555-0000-4000-8000-000000000001';
  fis constant uuid := '55555555-0000-4000-8000-000000000005';  -- Diego: verificado hace 10 días
  t timestamptz := tests.next_local(2, '16:00');
  b uuid;
  b2 uuid;
  bk public.bookings;
  res text;
  pcts integer[];
  launch_ids uuid[];
  q uuid;
begin
  b := tests.book(carolina, mat, t, 60, 'online', 'media', 1, null, array[sofia]);
  select * into bk from public.bookings where id = b;

  -- ── Registrar el pago (solo el service role, después de consultar la API)
  perform tests.act_as_service();
  res := public.record_provider_payment(b, 'mp-1', bk.total_clp - 1);
  perform tests.check('un monto distinto no confirma: queda como pago sobrante', res = 'stray');
  perform tests.check('el pago sobrante queda para reembolsar',
    exists (select 1 from public.stray_payments where provider_payment_id = 'mp-1' and refunded_at is null));
  perform tests.check('la reserva sigue esperando el pago',
    (select status from public.bookings where id = b) = 'pending_payment');
  perform tests.check('repetir el aviso de un pago sobrante no lo duplica',
    public.record_provider_payment(b, 'mp-1', bk.total_clp - 1) = 'already_recorded');

  res := public.record_provider_payment(b, 'mp-2', bk.total_clp);
  select * into bk from public.bookings where id = b;
  perform tests.check('el pago correcto confirma la clase', res = 'confirmed' and bk.status = 'confirmed');
  perform tests.check('queda la hora del pago', bk.paid_at is not null);
  perform tests.check('plazo para acusar recibo: 12 h desde el pago (la clase es en días)',
    bk.ack_deadline = least(bk.paid_at + interval '12 hours', bk.starts_at)
    and bk.ack_deadline = bk.paid_at + interval '12 hours');
  perform tests.check('regreso y webhook repetidos: idempotente',
    public.record_provider_payment(b, 'mp-2', bk.total_clp) = 'already_recorded');
  perform tests.check('un segundo pago de una clase ya pagada es sobrante',
    public.record_provider_payment(b, 'mp-3', bk.total_clp) = 'stray');
  perform tests.check('solo un pago registrado', (select count(*) from public.payments where booking_id = b) = 1);

  -- ── El dinero y las transiciones los cuida la base
  perform tests.act_as_system();
  perform tests.expect_error('el dinero de una reserva está congelado (incluso para el sistema)',
    format('update public.bookings set total_clp = 1, subtotal_clp = 1 where id = %L', b), 'congelado');
  perform tests.expect_error('el IVA congelado no cambia',
    format('update public.bookings set vat_bp = 0 where id = %L', b), 'congelado');
  perform tests.expect_error('una transición inválida falla',
    format($q$update public.bookings set status = 'pending_payment' where id = %L$q$, b), 'Transición inválida');
  perform tests.expect_error('el cliente de una reserva no cambia',
    format('update public.bookings set client_id = %L where id = %L', ignacio, b), 'no cambia');

  -- ── Acusar recibo: solo el profesor de la clase
  perform tests.act_as(matias_user);
  perform tests.expect_error('otro profesor no confirma la clase',
    format('select public.acknowledge_booking(%L)', b), 'No puedes confirmar');
  perform tests.act_as(camila_user);
  perform public.acknowledge_booking(b);
  perform tests.act_as_system();
  select * into bk from public.bookings where id = b;
  perform tests.check('el profesor confirma: acknowledged', bk.status = 'acknowledged' and bk.acknowledged_at is not null);

  -- ── Checkout vencido: libera el horario
  b2 := tests.book(ignacio, mat, t + interval '2 hours', 60, 'online', 'paes', 1, null, array[ignacio_l]);
  update public.bookings set payment_deadline = now() - interval '1 minute' where id = b2;
  perform tests.act_as_service();
  perform tests.check('el vencimiento pasa a expired lo impago', public.expire_unpaid_bookings() = 1);
  perform tests.act_as_system();
  perform tests.check('la reserva quedó expired', (select status from public.bookings where id = b2) = 'expired');
  perform tests.act_as_service();
  q := public.create_quote(mat, t + interval '2 hours', 60, 'online', 'media', 1, null, false);
  perform tests.check('el horario vencido vuelve a estar disponible', q is not null);
  perform tests.check('pagar una reserva vencida no la revive',
    public.record_provider_payment(b2, 'mp-4', (select total_clp from public.bookings where id = b2)) = 'stray');

  -- ── Programa de lanzamiento: 7% en las 3 primeras clases (Diego, verificado hace 10 días)
  perform tests.act_as_system();
  for i in 0..3 loop
    launch_ids := launch_ids || tests.book(ignacio, fis, t + make_interval(hours => i), 60, 'online', 'universidad', 1,
                                           null, array[ignacio_l]);
  end loop;
  select array_agg(commission_pct::integer order by starts_at) into pcts from public.bookings where id = any (launch_ids);
  perform tests.check('las 3 primeras clases van al 7%; la cuarta a su puja (20%)', pcts = array[7, 7, 7, 20]);
  select * into bk from public.bookings where id = launch_ids[1];
  perform tests.check('el lanzamiento queda congelado en la reserva', bk.launch_program);
  perform tests.check('comisión al 7% de un neto de $14.286 = $1.000',
    bk.total_clp = 17000 and bk.net_total_clp = 14286 and bk.commission_clp = 1000);

  -- Si una reserva del lanzamiento muere, el cupo vuelve
  update public.bookings set payment_deadline = now() - interval '1 minute' where id = launch_ids[1];
  perform public.expire_unpaid_bookings();
  b := tests.book(ignacio, fis, t + interval '4 hours', 60, 'online', 'universidad', 1, null, array[ignacio_l]);
  perform tests.check('el cupo liberado vuelve al 7%', (select commission_pct from public.bookings where id = b) = 7);

  -- Pasados los 3 meses, no aplica
  update public.providers set verified_at = now() - interval '4 months' where slug = 'diego-munoz';
  b := tests.book(carolina, fis, t + interval '1 day' + interval '4 hours', 60, 'online', 'media', 1,
                  null, array[sofia]);
  perform tests.check('con más de 3 meses verificado, va a su puja',
    (select commission_pct = 20 and not launch_program from public.bookings where id = b));
end
$$;

rollback;
