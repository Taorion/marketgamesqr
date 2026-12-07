// Public validation text must describe the rejected rule without echoing submitted values.
const fieldLabels = {
  layout_revision:'Versión del diseño', player_limit:'Límite de participantes', team:'Equipo', scenario_id:'Escenario', room_id:'Sala', round_id:'Ronda',
  seq:'Secuencia de la partida', x:'Posición horizontal', y:'Posición vertical', guest_token:'Acceso de invitado', visibility:'Visibilidad', duration_seconds:'Duración en segundos', scenario:'Escenario',
  auto_renewal_consent:'Autorización de renovación automática', grant_type:'Tipo de autorización', scope:'Permiso', issuer_nit:'NIT del emisor', xml:'Archivo de factura', partner_id:'Aliado', scopes:'Permisos', entity_kind:'Tipo de entidad', identification:'Identificación',
  sandbox_e2e:'Prueba de integración', issuer_authorization_process:'Proceso de autorización del emisor', consent_flow:'Proceso de consentimiento', privacy_review_requested:'Solicitud de revisión de privacidad', security_review_requested:'Solicitud de revisión de seguridad', listed:'Visibilidad en el directorio', synthetic_only:'Uso exclusivo de datos de prueba',
  app_id:'Aplicación', identity_id:'Identidad', merchant_id:'Comercio', text_version:'Versión del texto', number:'Número', layout:'Diseño', cta_url:'Enlace del botón', start_hour_utc:'Hora de inicio UTC', end_hour_utc:'Hora de cierre UTC', events:'Eventos', orientation:'Orientación', game_key:'Juego', max_sessions:'Máximo de sesiones', reward_cap:'Límite de premios', reward_cost_minor:'Costo del premio en centavos', budget_minor:'Presupuesto en centavos', adult:'Confirmación de mayoría de edad',
  existing_sale_id:'Venta registrada', introduction:'Introducción', rating:'Calificación', mime:'Formato del archivo', purpose:'Finalidad', branch_ids:'Sedes', per_customer_limit:'Límite por cliente', commission_type:'Tipo de comisión', commission_value:'Valor de comisión', commission_base:'Base de la comisión', settlement_terms:'Condiciones de liquidación', unused_policy:'Política de beneficios sin usar', display_name:'Nombre visible', presentation:'Presentación', invitation:'Invitación', collect_phone:'Solicitud de teléfono', collect_email:'Solicitud de correo', request_key:'Identificador de la solicitud', marketing_issuer:'Autorización de novedades del emisor', marketing_ally:'Autorización de novedades del aliado', interests:'Intereses', findings:'Hallazgos', application:'Aplicación', next_step:'Siguiente paso', attended:'Asistencia',
  order_id:'Pedido', amount_cop:'Importe en pesos', expected_period_end:'Fecha de finalización del periodo', lead_days:'Días de anticipación', tax_id:'Identificación tributaria', next_review:'Próxima revisión', website_trap:'Verificación del formulario', offers:'Ofertas', portfolio:'Portafolio', method:'Método',
  registration_type: 'Tipo de registro',
  name: 'Nombre', full_name: 'Nombre completo', business_name: 'Nombre del negocio', company_name: 'Nombre de la empresa',
  owner_name: 'Nombre de la persona de contacto', owner_email: 'Correo de contacto', owner_password: 'Contraseña del administrador',
  contact_name: 'Nombre de contacto', customer_name: 'Nombre del cliente', player_name: 'Nombre del participante',
  email: 'Correo electrónico', phone: 'Teléfono', whatsapp: 'WhatsApp', password: 'Contraseña',
  current_password: 'Contraseña actual', new_password: 'Nueva contraseña', password_confirm: 'Confirmación de contraseña',
  confirm_password: 'Confirmación de contraseña', slug: 'Identificador del enlace', title: 'Título', description: 'Descripción',
  message: 'Mensaje', subject: 'Asunto', body: 'Contenido', text: 'Texto', note: 'Nota', notes: 'Notas', reason: 'Motivo',
  company: 'Empresa', customer: 'Cliente', player: 'Participante', address: 'Dirección', city: 'Ciudad', country: 'País',
  document_id: 'Documento de identidad', document_number: 'Número de documento', document_type: 'Tipo de documento',
  declared_document_key: 'Documento de identidad', nit: 'NIT o cédula', owner_document: 'Documento del administrador',
  url: 'Enlace', source_url: 'Enlace de origen', website: 'Sitio web', image_url: 'Imagen', logo_url: 'Logo', meet_url: 'Enlace de la reunión',
  quantity: 'Cantidad', amount: 'Importe', price: 'Precio', own_price: 'Precio propio', unit_price: 'Precio por unidad',
  currency: 'Moneda', discount: 'Descuento', percent: 'Porcentaje', percentage: 'Porcentaje', total: 'Total',
  starts_at: 'Fecha de inicio', ends_at: 'Fecha de cierre', expires_at: 'Fecha de vencimiento', expires_mode: 'Vencimiento',
  expiration_days: 'Días de vigencia', occurred_on: 'Fecha del movimiento', paid_on: 'Fecha del pago', target_date: 'Fecha prevista',
  opening_date: 'Fecha del saldo inicial', opening_amount: 'Saldo inicial', as_of: 'Fecha de referencia', next_due: 'Próximo vencimiento',
  valued_on: 'Fecha de valoración', date: 'Fecha', time: 'Hora', day: 'Día', month: 'Mes', year: 'Año',
  hours: 'Horarios', open: 'Hora de apertura', close: 'Hora de cierre', timezone: 'Zona horaria',
  terms_accepted: 'Aceptación de los términos', privacy_accepted: 'Autorización de privacidad', consent: 'Autorización',
  confirmed: 'Confirmación', marketing_consent: 'Autorización para recibir novedades',
  type: 'Tipo', kind: 'Tipo', status: 'Estado', role: 'Permisos del usuario', category: 'Categoría', mode: 'Modalidad',
  plan_code: 'Plan', subscription_status: 'Estado de la suscripción', package_size: 'Paquete inicial',
  public_label: 'Etiqueta visible', package_notes: 'Nota interna del paquete', label: 'Etiqueta',
  questions: 'Preguntas', question: 'Pregunta', question_text: 'Texto de la pregunta', options: 'Opciones', answers: 'Respuestas',
  answer: 'Respuesta', correct_answer: 'Respuesta correcta', correct_option: 'Opción correcta', correct_index: 'Respuesta correcta',
  survey_questions: 'Preguntas de la encuesta', open_question: 'Pregunta abierta', placeholder: 'Texto de ayuda',
  items: 'Productos', products: 'Productos', variants: 'Variantes', entries: 'Movimientos', rows: 'Filas', zones: 'Zonas de entrega',
  payment_instructions: 'Instrucciones de pago', terms: 'Condiciones', references: 'Indicaciones de la dirección', fee: 'Costo de entrega',
  benefit: 'Beneficio', benefit_type: 'Tipo de beneficio', benefit_label: 'Nombre del beneficio', benefit_value: 'Valor del beneficio',
  reward: 'Premio', reward_label: 'Nombre del premio', reward_conditions: 'Condiciones del premio', reward_config: 'Configuración del premio',
  reward_type: 'Tipo de premio', reward_value: 'Valor del premio', score_rewards: 'Premios por puntaje',
  min_score: 'Puntaje mínimo', max_score: 'Puntaje máximo', touch_zones: 'Zonas táctiles',
  position_percent: 'Posición en porcentaje', start_percent: 'Inicio de la zona en porcentaje', end_percent: 'Fin de la zona en porcentaje',
  reveal_cards: 'Tarjetas para descubrir', spin_rewards: 'Premios de la ruleta', thermometer_discounts: 'Descuentos del termómetro',
  max_winners: 'Máximo de ganadores', max_awards: 'Máximo de premios', activation_type: 'Tipo de activación',
  qr_origin_type: 'Origen de los QR', channel_use: 'Canal de distribución', acquisition_channel: 'Canal de captación',
  launch_channels: 'Canales de lanzamiento', launch_channel_refs: 'Canales de lanzamiento', objective: 'Objetivo',
  budget_total: 'Presupuesto total', expected_sales_goal: 'Meta de ventas', expected_leads_goal: 'Meta de contactos',
  expected_redemptions_goal: 'Meta de beneficios canjeados', strategy_summary: 'Resumen de la estrategia',
  principal: 'Saldo del crédito', credit_type: 'Tipo de crédito', rate_percent: 'Tasa de interés', rate_type: 'Tipo de tasa',
  months: 'Número de meses', installment: 'Cuota', monthly_fee: 'Cargo mensual', accrued_interest: 'Intereses acumulados',
  prepayment_fee: 'Cargo por pago anticipado', lump_sum: 'Abono extraordinario', extra_monthly: 'Abono mensual adicional',
  charges: 'Cargos adicionales', lender: 'Entidad del crédito', projection_mode: 'Forma de proyección', on_payoff: 'Cobro al liquidar',
  principal_paid: 'Abono al capital', interest_paid: 'Intereses pagados', fees_paid: 'Cargos pagados', charge_payments: 'Pagos de cargos',
  estimated_price: 'Precio estimado', actual_price: 'Precio real', actual_quantity: 'Cantidad real', estimated_amount: 'Importe estimado',
  expected_unit_price: 'Precio por unidad', unit: 'Unidad', unit_of_measure: 'Unidad de medida', merchant: 'Comercio',
  sku: 'Referencia del producto', brand: 'Marca', code: 'Código', device_name: 'Nombre del dispositivo',
  file_name: 'Nombre del archivo', mime_type: 'Formato del archivo', media_assets: 'Imágenes adjuntas', email_attachments: 'Archivos adjuntos',
  business_id: 'Negocio', campaign_id: 'Campaña', product_id: 'Producto', variant_id: 'Variante', branch_id: 'Sede',
  customer_id: 'Cliente', user_id: 'Usuario', seller_id: 'Embajador', reward_id: 'Premio', game_id: 'Juego',
  category_id: 'Categoría', subcategory_id: 'Subcategoría', zone_id: 'Zona de entrega', book_id: 'Contabilidad',
  from_book_id: 'Contabilidad de origen', to_book_id: 'Contabilidad de destino', debt_id: 'Crédito',
  entry_id: 'Movimiento', sale_id: 'Compra', publication_id: 'Publicación', prospect_id: 'Prospecto',
  acquisition_channel_id: 'Canal de captación', selected_business_id: 'Negocio',
  enabled: 'Habilitación', paused: 'Pausa', is_active: 'Estado activo', required: 'Dato obligatorio',
  limit: 'Cantidad de resultados', offset: 'Inicio de la lista', page: 'Página', search: 'Búsqueda', query: 'Búsqueda',
  A: 'Opción A', B: 'Opción B', C: 'Opción C', D: 'Opción D', action: 'Acción', action_title: 'Título del botón',
  action_type: 'Tipo de acción', action_url: 'Enlace del botón', alias: 'Nombre corto', anchor: 'Ubicación del enlace',
  audience: 'Público', audience_filters: 'Filtros del público', attendance: 'Asistencia', capacity: 'Cupos',
  additional_budget: 'Presupuesto adicional', agreement_notes: 'Notas del convenio', allowed_modules: 'Módulos permitidos',
  addon_code: 'Módulo adicional', activation_id: 'Activación', affiliate_id: 'Afiliado', asset_id: 'Archivo',
  assigned_business_id: 'Negocio asignado', attachment_asset_ids: 'Archivos adjuntos', banner_url: 'Imagen de portada',
  barcode: 'Código de barras', base_amount: 'Importe base', basis: 'Forma de calcular el importe', beneficiary: 'Beneficiario',
  benefit_applied: 'Beneficio aplicado', benefit_timing: 'Momento de entrega del beneficio', benefits: 'Beneficios',
  billed_amount: 'Importe facturado', billing_cycle: 'Frecuencia de cobro', bonus_tickets: 'Tickets adicionales',
  box_id: 'Caja', boxes: 'Cajas', cash_box_id: 'Caja', from_box_id: 'Caja de origen', to_box_id: 'Caja de destino', source_box_id: 'Caja de origen',
  branch_authorization_scope: 'Sedes autorizadas', branching_rules: 'Reglas de las respuestas', brand_id: 'Marca', brand_name: 'Nombre de la marca',
  buyer_email: 'Correo del comprador', buyer_name: 'Nombre del comprador', buyer_public_id: 'Cuenta del comprador',
  catalog_id: 'Catálogo', card_valid_days: 'Días de vigencia del carné', checklist: 'Lista de comprobación', ciiu: 'Actividad económica',
  client_notes: 'Notas del cliente', commercial_advisor_id: 'Asesor comercial', commercial_owner_user_id: 'Responsable comercial',
  communication_id: 'Comunicación', communication_sender_email: 'Correo del remitente', communication_sender_name: 'Nombre del remitente',
  communication_type: 'Tipo de comunicación', compare_at_price: 'Precio de referencia', comparison_quantity: 'Cantidad para comparar',
  competitive_product_id: 'Producto para comparar', competitor_id: 'Competidor', competitor_name: 'Nombre del competidor', competitor_price: 'Precio del competidor',
  concession: 'Concesión comercial', condition: 'Condición', conditions: 'Condiciones', contact_preference: 'Preferencia de contacto',
  contacts: 'Contactos', contingency_percent: 'Porcentaje para imprevistos', conversion_days: 'Días para concretar la venta',
  cost_model: 'Forma de calcular costos', cover_image_url: 'Imagen de portada', cover_url: 'Imagen de portada',
  coverage_type: 'Cobertura', csv_text: 'Contenido del archivo de importación', cta_label: 'Texto del botón',
  customer_condition: 'Condición del cliente', cycle_id: 'Ciclo', decision: 'Decisión', decision_maker: 'Persona que decide la compra',
  default_cta_label: 'Texto predeterminado del botón', default_seller_user_id: 'Embajador asignado',
  delivered_assets: 'Materiales entregados', delivery_attachment_asset_ids: 'Archivos para entregar', delivery_material: 'Material de entrega',
  delivery_state: 'Estado de la entrega', desired_outcome: 'Resultado esperado', destination: 'Destino', detail: 'Detalle',
  detail_badges: 'Etiquetas del detalle', details_description: 'Descripción detallada', details_title: 'Título del detalle',
  digital_asset_id: 'Archivo digital', display_order: 'Orden de visualización', document_key: 'Documento de identidad',
  document_notice_accepted: 'Aceptación de la verificación del documento', document_confirmation: 'Confirmación del documento',
  download_button_text: 'Texto del botón de descarga', due_at: 'Fecha de vencimiento', due_date: 'Fecha de vencimiento',
  duration_minutes: 'Duración en minutos', duration_ms: 'Duración en milisegundos', email_body: 'Contenido del correo',
  estimated_impact: 'Impacto estimado', event_type: 'Tipo de evento', evidence: 'Evidencia', evidence_note: 'Nota de la evidencia',
  evidence_refs: 'Evidencias adjuntas', execution_mode: 'Forma de ejecución', expense_pattern: 'Patrón de gasto',
  favoriteProduct: 'Producto favorito', fields: 'Campos', filename: 'Nombre del archivo', finding_id: 'Hallazgo', finding_type: 'Tipo de hallazgo',
  first_surname: 'Primer apellido', second_surname: 'Segundo apellido', given_names: 'Nombres',
  followup_hours: 'Horas hasta el seguimiento', food_daily: 'Presupuesto diario de alimentación', food_days: 'Días de alimentación',
  free_program: 'Programa gratuito', free_total: 'Presupuesto adicional', frequency: 'Frecuencia', from: 'Desde', to: 'Hasta',
  gallery: 'Galería', game_config: 'Configuración del juego', gift: 'Regalo', giftBudget: 'Presupuesto del regalo',
  gift_max: 'Valor máximo del regalo', gift_min: 'Valor mínimo del regalo', gift_payment_instructions: 'Instrucciones de pago del regalo',
  gift_terms: 'Condiciones del regalo', healthy_tax: 'Impuesto saludable', horizon_days: 'Días disponibles para reservar',
  host_ids: 'Anfitriones', hypothesis: 'Hipótesis', ids: 'Registros seleccionados', impact: 'Impacto', impact_level: 'Nivel de impacto',
  ingredients_or_details: 'Ingredientes o detalles', insight_id: 'Hallazgo', insight_scope: 'Alcance del hallazgo',
  instructions: 'Instrucciones', interaction_config: 'Configuración de la interacción', interactive_activation_id: 'Activación',
  interest: 'Interés', interest_name: 'Nombre del interés', internal_unit_price_cop: 'Precio interno por unidad en pesos',
  inventory_product_id: 'Producto del inventario', investment_amount: 'Inversión', invoice_number: 'Número de factura',
  language_code: 'Idioma', last_material_sent: 'Último material enviado', latitude: 'Latitud', longitude: 'Longitud',
  lead_capture_activation_id: 'Activación de captación', lead_id: 'Contacto', legal_version: 'Versión de los términos',
  lifecycle_status: 'Estado del registro', line_items: 'Productos', line_total: 'Total del producto', local_date: 'Fecha local',
  lockedPercent: 'Porcentaje reservado', lodging_basis: 'Forma de calcular el alojamiento', lodging_price: 'Precio del alojamiento',
  lost_classification: 'Motivo de pérdida', material_type: 'Tipo de material', max_participants: 'Máximo de participantes',
  max_qr_per_person: 'Máximo de QR por persona', max_rewards: 'Máximo de premios', max_trial_days: 'Máximo de días de prueba',
  min_stock_quantity: 'Existencias mínimas', mission_id: 'Misión', modules: 'Módulos', need: 'Necesidad',
  next_action: 'Próxima acción', next_action_at: 'Fecha de la próxima acción', next_contact_at: 'Próximo contacto', next_date: 'Próxima fecha',
  nights: 'Noches', notifications: 'Notificaciones', objection_resolution: 'Respuesta a la objeción', objection_status: 'Estado de la objeción',
  objection_type: 'Tipo de objeción', objections: 'Objeciones', observation: 'Observación', occurred_at: 'Fecha del movimiento',
  opportunity_ids: 'Oportunidades', order_index: 'Orden', organization: 'Organización', our_price: 'Precio propio',
  participant_id: 'Participante', partner_name: 'Nombre del aliado', pawn: 'Ficha', payment_method: 'Medio de pago',
  payment_order_id: 'Orden de pago', payment_reference: 'Referencia del pago', people: 'Personas', period: 'Periodo',
  period_budget: 'Presupuesto del periodo', period_start: 'Inicio del periodo', period_end: 'Fin del periodo', period_type: 'Tipo de periodo',
  permissions: 'Permisos', phase: 'Etapa', phone_number_id: 'Número de WhatsApp configurado', plan_codes: 'Planes', platform: 'Plataforma',
  points_awarded: 'Puntos entregados', points_rules: 'Reglas de puntos', policy_id: 'Política comercial', position: 'Posición',
  preferences: 'Preferencias', preferredChannel: 'Canal preferido', preferred_channel: 'Canal preferido', preferredContactTime: 'Horario de contacto',
  previous_price: 'Precio anterior', price_before_tax: 'Precio antes de impuestos', priority: 'Prioridad', priority_score: 'Puntaje de prioridad',
  product_or_service: 'Producto o servicio', product_promotion: 'Promoción del producto', product_targets: 'Productos seleccionados',
  product_valid_days: 'Días de vigencia del producto', program_id: 'Programa', progress_percent: 'Porcentaje de avance', promotional_price: 'Precio promocional',
  proposal: 'Propuesta', prospect_ref: 'Prospecto', public_slug: 'Identificador del enlace público', purchaseIntent: 'Intención de compra',
  purchaseWindow: 'Plazo de compra', purchases: 'Compras', q: 'Búsqueda', qr_expires_after_hours: 'Horas de vigencia del QR',
  question_type: 'Tipo de pregunta', questionnaire: 'Cuestionario', ranking_type: 'Tipo de clasificación', recipient: 'Destinatario',
  recipient_email: 'Correo del destinatario', recipient_name: 'Nombre del destinatario', recipient_phone: 'Teléfono del destinatario',
  recipient_public_id: 'Cuenta del destinatario', recipients: 'Destinatarios', recommendation: 'Recomendación', recommended_action: 'Acción recomendada',
  recommended_inventory_product_id: 'Producto recomendado', recommended_product: 'Producto recomendado', recorded_amount: 'Importe registrado',
  recovery_benefit_id: 'Beneficio de recuperación', recovery_detail: 'Detalle de recuperación', recovery_offer: 'Oferta de recuperación',
  recycle_at: 'Fecha de recuperación', recycle_channel: 'Canal de recuperación', recycle_note: 'Nota de recuperación',
  recycle_owner: 'Responsable de recuperación', recycle_reason: 'Motivo de recuperación', recycle_responsible: 'Responsable de recuperación',
  recycle_strategy: 'Estrategia de recuperación', recycle_target_phase: 'Etapa de destino', recycling_case_id: 'Caso de recuperación',
  redemption_points_cost: 'Puntos necesarios para canjear', reference: 'Referencia', referred_affiliate_id: 'Afiliado referido',
  referred_contact: 'Contacto referido', referrer: 'Persona que refiere', related_campaign_id: 'Campaña relacionada',
  remind_days: 'Días de anticipación del recordatorio', reminder_at: 'Fecha del recordatorio', reminder_day: 'Día del recordatorio',
  reminder_hours: 'Horas de anticipación del recordatorio', reprocess_phase: 'Etapa para retomar', required_points: 'Puntos requeridos',
  resource_id: 'Programa o recurso', resource_type: 'Tipo de recurso', resource_url: 'Enlace del recurso', response: 'Respuesta',
  responsible: 'Responsable', result: 'Resultado', result_note: 'Nota del resultado', result_profile: 'Perfil del resultado',
  revenue_potential: 'Ingreso potencial', review_at: 'Fecha de revisión', reward_pass: 'Pase de beneficio', reward_rule_id: 'Regla del premio',
  reward_ticket_cost: 'Tickets necesarios para el premio', rewards: 'Premios', risk_score: 'Puntaje de riesgo', risk_signals: 'Señales de riesgo',
  rms_phase: 'Etapa comercial', rooms: 'Habitaciones', runs: 'Intentos', sales_advisor_code: 'Código del asesor',
  scheduled_for: 'Fecha programada', scoring_rules: 'Reglas de puntaje', season_id: 'Temporada', section: 'Sección',
  security_pin: 'PIN de seguridad', selected_choice: 'Opción seleccionada', seller_user_id: 'Embajador', sender_email: 'Correo del remitente',
  sender_name: 'Nombre del remitente', service_assigned: 'Servicio asignado', severity: 'Gravedad', shopping_origin: 'Origen del producto',
  short_description: 'Descripción breve', signals: 'Señales', slogan: 'Eslogan', social_copy: 'Texto para redes', sort: 'Orden de la lista',
  source_module: 'Módulo de origen', source_reliability: 'Confiabilidad de la fuente', splits: 'Distribución del importe',
  stage: 'Etapa', stamps_required: 'Sellos requeridos', state: 'Estado', stock_quantity: 'Existencias', stock_status: 'Estado del inventario',
  strategy: 'Estrategia', streaks: 'Rachas', stylePreference: 'Estilo preferido', subscription_current_period_ends_at: 'Vencimiento de la suscripción',
  subtitle: 'Subtítulo', subtotal: 'Subtotal', success_message: 'Mensaje de confirmación', summary: 'Resumen', tags: 'Etiquetas',
  target_new_customers: 'Meta de clientes nuevos', target_revenue: 'Meta de ingresos', target_segment: 'Segmento de clientes', target_units: 'Meta de unidades',
  tasks: 'Tareas', tax_base: 'Base del impuesto', tax_percent: 'Porcentaje del impuesto', template_name: 'Nombre de la plantilla',
  template_values: 'Datos de la plantilla', terms_version: 'Versión de los términos', theme_color: 'Color principal', threat_level: 'Nivel de amenaza',
  threshold: 'Límite', ticket: 'Ticket', ticket_action: 'Acción del ticket', ticket_cost: 'Costo en tickets', ticket_url: 'Enlace del ticket',
  ticket_valid_days: 'Días de vigencia del ticket', to_phase: 'Etapa de destino', top_limit: 'Cantidad máxima de resultados',
  total_orders: 'Total de pedidos', transfer_reference: 'Referencia de la transferencia', trial_days: 'Días de prueba',
  unassigned_amount: 'Importe sin asignar', unit_cost: 'Costo por unidad', unit_id: 'Unidad', unit_label: 'Nombre de la unidad',
  urgency: 'Urgencia', usage: 'Uso', usageContext: 'Contexto de uso', usage_mode: 'Forma de uso', valid_days: 'Días de vigencia',
  valid_until: 'Vigente hasta', version_label: 'Nombre de la versión', view: 'Vista', visual_config: 'Apariencia',
  web_showcase_id: 'Vitrina', web_showcase_product_id: 'Producto de la vitrina', weight: 'Peso', whatsapp_body: 'Mensaje de WhatsApp',
  whatsapp_message_template: 'Plantilla de WhatsApp', whatsapp_number: 'Número de WhatsApp', why_now: 'Motivo para actuar ahora', withholding_cop: 'Retención en pesos',
  accept_proposals: 'Recepción de propuestas', accumulation_terms: 'Condiciones para acumular puntos',
  acknowledge_pending_documents: 'Confirmación de documentos pendientes', acquisition_tracking_source: 'Origen de la captación',
  activate_business_users: 'Activación de los usuarios del negocio', activated_at: 'Fecha de activación',
  additional_confirmation: 'Confirmación adicional', adult_confirmed: 'Confirmación de mayoría de edad', advance_phase: 'Avance de etapa',
  affiliate_point_amount_cop: 'Valor del punto en pesos', affiliate_referral_points_rate: 'Porcentaje de puntos por referido',
  affiliate_referral_points_rounding: 'Redondeo de puntos', affiliate_referral_purchase_points: 'Puntos por compra del referido',
  affiliate_referral_registration_points: 'Puntos por registro del referido', agenda_priority: 'Prioridad en la agenda',
  agenda_status: 'Estado en la agenda', agenda_tasks: 'Tareas de la agenda', aggressiveness_level: 'Intensidad de la estrategia',
  allow_manual: 'Permitir registro manual', archived: 'Archivo del registro', area_affected: 'Área afectada', asset: 'Archivo',
  attendance_owner: 'Responsable de la asistencia', attribution_model: 'Forma de atribuir la venta', attribution_search: 'Búsqueda de atribución',
  attribution_source: 'Origen de la venta', attribution_status: 'Estado de la atribución', auto_receive: 'Recepción automática',
  available: 'Disponibilidad', bank_ownership_checked: 'Verificación de la cuenta bancaria', base64: 'Archivo adjunto', blocked: 'Bloqueo',
  body_parameters: 'Datos del mensaje', brand_internal_id: 'Marca', brand_logo_url: 'Logo de la marca', business_account_id: 'Cuenta del negocio',
  business_ids: 'Negocios seleccionados', buyer_authorized: 'Autorización del comprador', campaign_cost_calculator: 'Costos de la campaña',
  can_redeem_cross_business: 'Permiso para validar en otros negocios', capture_config: 'Configuración de captación', capture_purchases: 'Registro de compras',
  capture_source: 'Origen del contacto', card_metadata: 'Datos del carné', carry_forward: 'Trasladar productos pendientes',
  ciiu_checked: 'Verificación de la actividad económica', ciiu_terms_accepted: 'Aceptación de las condiciones de la actividad económica',
  claim_required: 'Registro obligatorio para recibir el beneficio', clear_photo: 'Eliminar la foto', client_setup_completed_at: 'Fecha de configuración',
  commercial_route: 'Ruta comercial', commercial_settings: 'Configuración comercial', competes_brand: 'Comparación de marca',
  competes_events: 'Comparación de eventos', competes_experience: 'Comparación de experiencia', competes_financing: 'Comparación de financiación',
  competes_location: 'Comparación de ubicación', competes_partnerships: 'Comparación de alianzas', competes_price: 'Comparación de precios',
  competes_promotions: 'Comparación de promociones', competes_quality: 'Comparación de calidad', competes_social_media: 'Comparación de redes sociales',
  confirm_full_consumption: 'Confirmación del consumo total', confirmed_at: 'Fecha de confirmación', consent_confirmed: 'Confirmación de la autorización',
  consent_required: 'Autorización requerida', consent_warning: 'Aviso de autorización', contact_consent_confirmed: 'Autorización de contacto',
  contacted_at: 'Fecha de contacto', content_base64: 'Archivo adjunto', cover_image_data_url: 'Imagen de portada', create_task: 'Crear tarea',
  created_at: 'Fecha de creación', data_use_confirmed: 'Autorización de uso de datos', document_physically_checked: 'Verificación del documento físico',
  documents_received: 'Documentos recibidos', documents_truthful: 'Confirmación de veracidad de los documentos', done: 'Tarea completada',
  expected_gross_cop: 'Importe esperado en pesos', expected_linked_prospect_id: 'Prospecto vinculado', expected_metric: 'Resultado esperado',
  expected_stamps: 'Sellos esperados', expected_voids: 'Anulaciones esperadas', file_base64: 'Archivo adjunto', form_config: 'Configuración del formulario',
  form_data: 'Datos del formulario', gift_enabled: 'Regalo habilitado', had_sale: 'Confirmación de venta', healthy_tax_id: 'Impuesto saludable',
  hired_at: 'Fecha de contratación', identity_checked: 'Verificación de identidad', in_cart: 'Producto en el carrito', include_history: 'Incluir historial',
  is_affiliate: 'Afiliación', is_ant_expense: 'Clasificar como gasto pequeño frecuente', is_featured: 'Destacar publicación',
  is_opportunity: 'Clasificar como oportunidad', is_threat: 'Clasificar como amenaza', is_winner: 'Resultado ganador',
  legal_terms_checked: 'Revisión de las condiciones legales', lifetime_access: 'Acceso vitalicio', marketing_authorized: 'Autorización de novedades',
  max_bonus_tickets: 'Máximo de tickets adicionales', metadata: 'Datos adicionales', monthly_payment_required: 'Mensualidad requerida',
  notarized_contract_checked: 'Verificación del contrato autenticado', one_per_day: 'Límite de una vez al día',
  partial_redemption_allowed: 'Permitir canjes parciales', payment_confirmed: 'Confirmación de pago', payment_received: 'Pago recibido',
  payment_verified: 'Verificación de pago', photo_checked: 'Verificación de la foto', photo_data_url: 'Foto',
  police_checked: 'Verificación de antecedentes de Policía', procuraduria_checked: 'Verificación de antecedentes de Procuraduría',
  published: 'Publicación', ready: 'Preparación completa', recycle_consent: 'Autorización para retomar el contacto',
  reminders_enabled: 'Recordatorios', remove_access_token: 'Eliminar la conexión', remove_api_key: 'Eliminar la clave de conexión',
  requires_document_check: 'Requerir verificación de documento', resend_api_key: 'Clave de conexión del correo', reset_password: 'Restablecer contraseña',
  retry_failed_only: 'Reintentar solo los envíos fallidos', revoke_benefits: 'Revocar beneficios', revoke_sessions: 'Cerrar sesiones',
  rms_risk_recovery_authorizations: 'Autorizaciones de recuperación', saved: 'Guardado', send_to_intelligence: 'Enviar a análisis',
  signed_and_notarized: 'Firma y autenticación del documento', stop_contact: 'Suspender contacto', subscription_verified: 'Suscripción verificada',
  tax_base_id: 'Base del impuesto', template_key: 'Plantilla', ticket_frame_data_url: 'Marco del ticket',
  transfer_verified: 'Transferencia verificada', transferable: 'Permitir transferir', two_for_one: 'Promoción dos por uno',
  unit_internal_id: 'Unidad', visible: 'Visibilidad', whatsapp_authorized: 'Autorización de WhatsApp', whatsapp_template_key: 'Plantilla de WhatsApp',
  documentId: 'Documento de identidad', resource_key: 'Identificador del recurso', access_token: 'Clave de conexión',
};

const words = {
  name: 'nombre', title: 'título', email: 'correo', phone: 'teléfono', document: 'documento', id: 'selección',
  customer: 'cliente', business: 'negocio', company: 'empresa', owner: 'administrador', contact: 'contacto',
  seller: 'embajador', player: 'participante', reward: 'premio', benefit: 'beneficio', campaign: 'campaña',
  product: 'producto', payment: 'pago', purchase: 'compra', sale: 'venta', subscription: 'suscripción',
  initial: 'inicial', final: 'final', current: 'actual', monthly: 'mensual', daily: 'diario', annual: 'anual',
  price: 'precio', amount: 'importe', quantity: 'cantidad', balance: 'saldo', total: 'total', cost: 'costo',
  min: 'mínimo', max: 'máximo', minimum: 'mínimo', maximum: 'máximo', days: 'días', hours: 'horas', minutes: 'minutos',
  seconds: 'segundos', months: 'meses', years: 'años', count: 'cantidad', size: 'tamaño',
  start: 'inicio', end: 'fin', date: 'fecha', time: 'hora', at: '', on: '', expires: 'vencimiento',
  image: 'imagen', logo: 'logo', file: 'archivo', attachment: 'adjunto', url: 'enlace', link: 'enlace',
  type: 'tipo', status: 'estado', mode: 'modalidad', code: 'código', label: 'etiqueta', description: 'descripción',
  notes: 'notas', note: 'nota', message: 'mensaje', content: 'contenido', text: 'texto', value: 'valor',
  percent: 'porcentaje', percentage: 'porcentaje', rate: 'tasa', discount: 'descuento', points: 'puntos', score: 'puntaje',
  tickets: 'tickets', qr: 'QR', package: 'paquete', plan: 'plan', free: 'gratis', paid: 'pagado',
  public: 'público', private: 'privado', internal: 'interno', external: 'externo', optional: 'opcional',
  address: 'dirección', city: 'ciudad', country: 'país', postal: 'postal', shipping: 'envío', delivery: 'entrega',
  category: 'categoría', subcategory: 'subcategoría', branch: 'sede', source: 'origen', target: 'destino',
  channel: 'canal', channels: 'canales', acquisition: 'captación', referral: 'referido',
  enabled: 'habilitación', active: 'activo', is: '', has: '', allow: 'permitir', allowed: 'permitido',
  terms: 'términos', privacy: 'privacidad', accepted: 'aceptación', consent: 'autorización', confirmation: 'confirmación',
  password: 'contraseña', confirm: 'confirmación', new: 'nuevo', full: 'completo', first: 'primer', last: 'último',
  configuration: 'configuración', config: 'configuración', settings: 'configuración', data: 'datos',
  goal: 'meta', expected: 'previsto', budget: 'presupuesto', leads: 'contactos', sales: 'ventas', redemptions: 'canjes',
};
const internalFields = new Set(['request_id', 'session_id', 'challenge_id', 'token', 'quote_token', 'revision', 'password_version',
  'access_key', 'acquisition_tracking_token', 'card_token', 'commercial_prospect_token', 'document_hashes',
  'endpoint', 'expected_balance_minor', 'expected_revision', 'expected_updated_at', 'game_session_token', 'idempotency_key',
  'last_operation', 'operation_key', 'summit_trace', 'version', 'expected_sha256']);
const containers = new Set(['metadata', 'data', 'input', 'payload', 'settings']);
const technicalMessage = /^(Invalid\b|Too (small|big)\b|Expected\b|Required\b|Unrecognized\b|Invalid input|Not multiple|String must|Number must)/i;

function fieldLabel(key) {
  if (internalFields.has(key)) return 'Datos de la solicitud';
  if (Object.hasOwn(fieldLabels, key)) return fieldLabels[key];
  const tokens = String(key).replace(/([a-z])([A-Z])/g, '$1_$2').toLowerCase().split('_');
  if (!tokens.length || tokens.some(token => !Object.hasOwn(words, token))) return 'Dato del formulario';
  const text = tokens.map(token => words[token]).filter(Boolean).join(' ');
  return text ? text[0].toUpperCase() + text.slice(1) : 'Dato del formulario';
}

function pathLabel(path) {
  return path.filter(key => !containers.has(key)).map(key => typeof key === 'number'
    ? `elemento ${key + 1}` : fieldLabel(key)).join(' · ') || 'Formulario';
}

function issueMessage(issue, source) {
  const path = issue.path || [];
  const key = path.at(-1);
  const label = pathLabel(path);
  const prefix = text => `${label}: ${text}`;
  if (path.some(part => internalFields.has(part))) return 'La información de esta pantalla ya no permite completar la operación. Actualiza la página e inténtalo de nuevo.';
  const custom = String(issue.message || '');
  if (custom && !technicalMessage.test(custom)) return path.length ? prefix(custom) : custom;
  const value = path.reduce((current, part) => current?.[part], source);
  switch (issue.code) {
    case 'invalid_type':
      if (value === undefined || value === null) return prefix('completa este dato para continuar.');
      if (issue.expected === 'number' || issue.expected === 'int' || issue.expected === 'bigint') {
        return prefix(issue.expected === 'int' ? 'escribe un número entero, sin decimales.' : 'escribe un número válido.');
      }
      if (issue.expected === 'boolean') return prefix('elige si deseas activar o desactivar esta opción.');
      if (issue.expected === 'array') return prefix('agrega los elementos usando las opciones del formulario.');
      if (issue.expected === 'object') return prefix('completa esta sección del formulario.');
      return prefix('escribe este dato como texto.');
    case 'too_small':
    case 'too_big': {
      const small = issue.code === 'too_small';
      const bound = small ? issue.minimum : issue.maximum;
      const origin = issue.origin || issue.type;
      if (origin === 'string' && /base64|data_url/.test(String(key))) return prefix(small
        ? 'adjunta el archivo de nuevo; no recibimos su contenido completo.'
        : 'el archivo supera el tamaño permitido en este formulario. Elige uno más pequeño.');
      if (origin === 'string') return prefix(`usa ${small ? 'al menos' : 'como máximo'} ${bound} ${bound === 1 ? 'carácter' : 'caracteres'}.`);
      if (origin === 'array' || origin === 'set') return prefix(`${small ? 'agrega al menos' : 'deja como máximo'} ${bound} ${bound === 1 ? 'elemento' : 'elementos'}.`);
      return prefix(`el valor debe ser ${small ? 'mayor' : 'menor'} ${issue.inclusive === false ? 'que' : 'o igual a'} ${bound}.`);
    }
    case 'invalid_format':
    case 'invalid_string': {
      const format = issue.format || issue.validation;
      const pattern = String(issue.pattern || '');
      if (format === 'email') return prefix('escribe un correo completo, por ejemplo nombre@correo.com.');
      if (format === 'url') return prefix('escribe un enlace completo, por ejemplo https://tusitio.com.');
      if (format === 'uuid' || format === 'guid') return prefix('vuelve a seleccionar este registro desde la lista. Si llegaste por un enlace, solicita uno nuevo.');
      if (format === 'date') return prefix('elige una fecha válida con día, mes y año.');
      if (format === 'datetime' || format === 'time') return prefix('elige una fecha u hora válida usando el selector del formulario.');
      if (/slug$/.test(String(key))) return prefix('usa solo letras minúsculas, números y guiones, sin espacios ni tildes.');
      const digits = pattern.match(/(?:\\d|\[0-9\])\{(\d+)(?:,(\d+))?\}\$/);
      if (digits) return prefix(digits[2]
        ? `escribe entre ${digits[1]} y ${digits[2]} dígitos, sin letras, espacios ni signos.`
        : `escribe los ${digits[1]} números del código recibido.`);
      if (/phone|whatsapp/.test(String(key))) return prefix('escribe el teléfono con indicativo de país y números, sin letras.');
      if (key === 'code' && pattern.includes('[A-Z2-9]{6}')) return prefix('escribe los 6 caracteres de la sala: letras de la A a la Z y números del 2 al 9.');
      if (['open', 'close', 'time'].includes(key)) return prefix('usa una hora entre 00:00 y 23:59, por ejemplo 09:30.');
      if (key === 'month') return prefix('elige el año y el mes; por ejemplo 2026-12.');
      if (/date$/.test(String(key))) return prefix('elige una fecha válida con día, mes y año.');
      if (/file_name|filename/.test(String(key)) && pattern.includes('csv')) return prefix(pattern.includes('xlsx')
        ? 'selecciona un archivo CSV o Excel (.xlsx).'
        : 'selecciona un archivo CSV (.csv).');
      if (/base64|data_url/.test(String(key))) return prefix('no pudimos leer el archivo. Vuelve a adjuntarlo en uno de los formatos indicados.');
      if (key === 'id') return prefix('vuelve a seleccionar este elemento antes de continuar.');
      if (key === 'resource_key') return prefix('usa entre 2 y 80 letras minúsculas, números, guiones o guiones bajos; comienza con una letra o un número.');
      if (/amount|price|principal|installment|fee|interest|lump_sum|extra_monthly|balance|food_daily|free_total/.test(String(key))) {
        const digits = String(issue.pattern || '').match(/\{1,(\d+)\}/)?.[1];
        return prefix(`escribe el importe sin símbolos de moneda ni separadores de miles${digits ? `, con hasta ${digits} cifras antes del punto` : ''}; usa un punto y hasta 2 decimales, por ejemplo 1500.50.`);
      }
      return prefix('el formato no es válido; revisa las indicaciones de este campo.');
    }
    case 'invalid_value':
    case 'invalid_enum_value':
    case 'invalid_literal':
      if ((issue.values || [issue.expected]).includes(true)) return prefix('marca la casilla de aceptación o confirmación para continuar.');
      return prefix('selecciona una de las opciones disponibles.');
    case 'not_multiple_of':
      return prefix(Number(issue.divisor || issue.multipleOf) === 0.01
        ? 'usa como máximo 2 decimales.' : `usa un múltiplo de ${issue.divisor || issue.multipleOf}.`);
    case 'unrecognized_keys':
      return 'El formulario contiene opciones que esta versión no reconoce. Actualiza la página e inténtalo de nuevo.';
    case 'invalid_union':
      return prefix('elige una opción y completa sus datos antes de continuar.');
    default:
      return prefix('revisa este dato; no cumple las condiciones indicadas en el formulario.');
  }
}

function validationDetails(error, source) {
  const fieldErrors = Object.create(null), formErrors = [], issues = [];
  function actionableIssues(issue) {
    if (issue.code !== 'invalid_union' || !issue.errors?.length) return [issue];
    // Only select a union branch when its data types match. Do not invent a user's choice.
    const matching = issue.errors.filter(branch => branch.every(item => !['invalid_type', 'invalid_value'].includes(item.code)));
    return matching.length === 1 ? matching[0].flatMap(actionableIssues) : [issue];
  }
  for (const issue of (error.issues || []).flatMap(actionableIssues)) {
    const message = issueMessage(issue, source);
    const path = issue.path || [];
    if (path.length) (fieldErrors[path[0]] ||= []).push(message);
    else formErrors.push(message);
    // Keep machine-readable paths for field highlighting, but no input values or schema internals.
    issues.push({ path, code: issue.code, message });
  }
  return { code: 'VALIDATION_ERROR', fieldErrors, formErrors, issues };
}

module.exports = { fieldLabel, pathLabel, issueMessage, validationDetails };
