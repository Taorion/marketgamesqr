const path = require("path");
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const authRoutes = require("./routes/authRoutes");
const qrRoutes = require("./routes/qrRoutes");
const businessRoutes = require("./routes/businessRoutes");
const agendaPushRoutes = require("./routes/agendaPushRoutes");
const gameRoutes = require("./routes/gameRoutes");
const dashboardRoutes = require("./routes/dashboardRoutes");
const portalRoutes = require("./routes/portalRoutes");
const adminRoutes = require("./routes/adminRoutes");
const businessPortalRoutes = require("./routes/businessPortalRoutes");
const businessQrRoutes = require("./routes/businessQrRoutes");
const smartCatalogRoutes = require("./routes/smartCatalogRoutes");
const interactiveActivationRoutes = require("./routes/interactiveActivationRoutes");
const leadCaptureRoutes = require("./routes/leadCaptureRoutes");
const digitalAssetRoutes = require("./routes/digitalAssetRoutes");
const affiliateRoutes = require("./routes/affiliateRoutes");
const salesRoutes = require("./routes/salesRoutes");
const publicGameRoutes = require("./routes/publicGameRoutes");
const publicQrRoutes = require("./routes/publicQrRoutes");
const publicAffiliateRoutes = require("./routes/publicAffiliateRoutes");
const publicSmartCatalogRoutes = require("./routes/publicSmartCatalogRoutes");
const contactRoutes = require("./routes/contactRoutes");
const publicCommunicationPreferenceRoutes = require("./routes/publicCommunicationPreferenceRoutes");
const packageSalesRoutes = require("./routes/packageSalesRoutes");
const { publicAttachmentDownload } = require("./controllers/rmsMachineController");
const paymentRoutes = require("./routes/paymentRoutes");
const rewardPassRoutes = require("./routes/rewardPassRoutes");
const whatsAppWebhookRoutes = require("./routes/businessCommunicationWhatsAppWebhookRoutes");
const {
  publicGet: publicRewardPassGet,
  publicClaim: publicRewardPassClaim,
  publicDownloadPdf: publicRewardPassDownloadPdf,
} = require("./controllers/rewardPassController");
const { env } = require("./config/env");
const { errorHandler } = require("./middleware/errorHandler");
const { portalWebAccessRequired } = require("./middleware/auth");
const { rateLimit } = require("./middleware/rateLimit");
const packageJson = require("../../package.json");

const app = express();
const rewardPassPublicReadLimit = rateLimit({ keyPrefix: "reward-pass-public-read", max: 180, windowMs: 15 * 60_000 });
const rewardPassPublicClaimLimit = rateLimit({
  keyPrefix: "reward-pass-public-claim",
  max: 12,
  windowMs: 15 * 60_000,
  message: "Demasiados intentos de activación. Espera unos minutos y vuelve a intentarlo.",
});
const projectRoot = path.join(__dirname, "../..");
const qoriWebRoot = path.join(projectRoot, "qori-web");
const staticOptions = { setHeaders: setUtf8StaticHeaders };
// Privacy controls must revalidate with the server, even when a page still has an old asset URL.
const privacyStaticFiles = new Set(['css/legal.css','css/cookie-consent.css','js/cookie-consent.js'].map(file=>path.resolve(qoriWebRoot,file)));
const utf8StaticExtensions = new Set([".css", ".html", ".js", ".json", ".svg", ".txt"]);
const longCacheStaticExtensions = new Set([
  ".css",
  ".js",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".svg",
  ".pdf",
  ".woff",
  ".woff2",
]);
const retiredPublicAssetPaths = new Set([
  "/marketgameshop.mp4",
  "/videosmg",
]);
const retiredPublicAssetPrefixes = [
  "/videosmg/",
];

function setUtf8StaticHeaders(res, filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (utf8StaticExtensions.has(ext)) {
    const currentType = res.getHeader("Content-Type");
    if (currentType && !String(currentType).toLowerCase().includes("charset=")) {
      res.setHeader("Content-Type", `${currentType}; charset=utf-8`);
    }
  }
  if (ext === ".html" || privacyStaticFiles.has(path.resolve(filePath))) {
    res.setHeader("Cache-Control", "no-cache, must-revalidate");
  } else if (longCacheStaticExtensions.has(ext)) {
    res.setHeader("Cache-Control", "public, max-age=2592000, stale-while-revalidate=604800");
  }
  if (res.locals.qoriPortalProtectedAsset) {
    res.setHeader("Cache-Control", "private, no-store, max-age=0");
    res.setHeader("Pragma", "no-cache");
  }
}

function blockRetiredPublicAssets(req, res, next) {
  const requestPath = req.path.toLowerCase();
  if (
    retiredPublicAssetPaths.has(requestPath) ||
    retiredPublicAssetPrefixes.some((prefix) => requestPath.startsWith(prefix))
  ) {
    res.set("Cache-Control", "public, max-age=86400");
    return res.status(410).type("text/plain").send("Recurso multimedia retirado.");
  }
  return next();
}

function addOriginVariant(origins, value) {
  if (!value) return;
  let url;
  try {
    url = new URL(value);
  } catch {
    return;
  }
  origins.add(url.origin);
  const host = url.hostname;
  const variantHost = host.startsWith("www.") ? host.slice(4) : `www.${host}`;
  url.hostname = variantHost;
  origins.add(url.origin);
}

function allowedCorsOrigins() {
  const origins = new Set(env.corsOrigins);
  addOriginVariant(origins, env.publicAppUrl);
  addOriginVariant(origins, env.publicValidatorUrl);
  addOriginVariant(origins, "https://gosqori.com");
  addOriginVariant(origins, "https://marketgamesqr.com");
  addOriginVariant(origins, "https://market-games-portal.onrender.com");
  return origins;
}

function corsOrigin(origin, callback) {
  if (!origin) {
    return callback(null, true);
  }
  if (allowedCorsOrigins().has(origin)) {
    return callback(null, true);
  }
  const error = new Error("CORS origin not allowed.");
  error.status = 403;
  return callback(error);
}

app.use(helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      "default-src": ["'self'"],
      "base-uri": ["'self'"],
      "object-src": ["'none'"],
      "script-src": [
        "'self'",
        "'unsafe-eval'",
        "'sha256-IHp/uS8mBTw7c/l/jF15NszNHWr0ClZaGSbEC0tBSUk='",
        "'sha256-Oc+70N0mYEuTXE/mDfwrSpVsc/qCHDZCdbVTtgrcBDU='",
      ],
      "style-src": ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com"],
      "font-src": ["'self'", "https://fonts.gstatic.com", "data:"],
      "img-src": ["'self'", "data:", "blob:", "https:"],
      "media-src": ["'self'", "blob:"],
      "connect-src": ["'self'", ...env.corsOrigins,
        ...[env.publicAppUrl, ...env.corsOrigins].filter(origin => /^https?:\/\//.test(origin)).map(origin => origin.replace(/^http/, 'ws'))],
      "frame-src": [
        "'self'",
        "https://mgcoffeeshop.netlify.app",
        "https://mgautoparts.netlify.app",
        "https://luxyandpets.com",
        "https://atelierdecoleccion.com",
        "https://drive.google.com",
      ],
      "form-action": ["'self'"],
      "worker-src": ["'self'", "blob:"],
    },
  },
}));
app.use(cors({ origin: corsOrigin }));
// Additive sandbox routes: own authentication, body limits and redacted errors before the legacy JSON parser.
require('./invoice/routes').install(app);
require('./play/routes').install(app);
// Email puede llevar hasta 8 MB de documentos y hasta 3 imágenes. Como ambos viajan
// codificados en base64, el cuerpo JSON necesita margen suficiente sin relajar las
// validaciones específicas de comunicaciones.
app.use(express.json({ limit: "26mb", verify: (req, _res, buffer) => { req.rawBody = Buffer.from(buffer); } }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

app.get("/api/health", (_req, res) => {
  res.json({ ok: true, database_configured: env.databaseConfigured,
    billing: {automatic_renewal_configured:Boolean(env.mercadoPagoAccessToken && env.mercadoPagoWebhookSecret),
      reconciliation_enabled:Boolean(env.mercadoPagoAccessToken && env.mercadoPagoWebhookSecret && process.env.SUBSCRIPTION_RECONCILIATION_ENABLED !== 'false')} });
});

app.get('/api/ready', async (_req,res,next) => {
  try {
    const result=await require('./services/readinessService').check();
    res.set('Cache-Control','no-store').status(result.ok?200:503).json(result);
  } catch(error) { next(error); }
});

app.get("/api/version", (_req, res) => {
  res.json({
    ok: true,
    name: packageJson.name,
    version: packageJson.version,
    node_env: env.nodeEnv,
    session_version: env.appSessionVersion,
    render_git_commit: process.env.RENDER_GIT_COMMIT || null,
  });
});

app.use("/api", (_req, res, next) => {
  res.set("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
  res.set("Pragma", "no-cache");
  res.set("Expires", "0");
  res.set("Surrogate-Control", "no-store");
  next();
});

app.use("/api/public", contactRoutes);
app.use("/api/public", publicCommunicationPreferenceRoutes);
app.use("/api/webhooks", whatsAppWebhookRoutes);

app.use((req, res, next) => {
  if (env.databaseConfigured || !req.path.startsWith("/api/")) {
    return next();
  }

  const publicCatalogPaths = new Set([
    "/api/public/packages",
    "/api/public/subscription-plans",
  ]);
  if (req.method === "GET" && publicCatalogPaths.has(req.path)) {
    return next();
  }

  return res.status(503).json({
    error: {
      message: "Base de datos no configurada. Reemplaza DATABASE_URL en .env; el valor actual contiene PROJECT_REF.",
      code: "DATABASE_URL_NOT_CONFIGURED",
    },
  });
});

app.use("/api/auth", authRoutes);
app.use(require('./middleware/customerBenefitGate').gate);
async function openPublicGift(req,res,next){try{const target=await require('./services/giftDeliveryService').publicGiftLink(req.params.id||req.query.gift);res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}).redirect(303,target);}catch(e){next(e);}}
app.get('/regalo/:id',openPublicGift);
// Preserve previously delivered links without putting Customer login in the way.
app.get(['/customer','/customer/','/customer/index.html'],(req,res,next)=>{
 if(req.query.gift)return openPublicGift(req,res,next);
 const target=!req.query.benefit&&require('./middleware/customerBenefitGate').publicBenefitPath(req.query.continue);
 if(target)return res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer'}).redirect(303,target);
 next();
});
app.use('/api/public/customer-portals',require('./routes/customerPortalRoutes').publicRouter);
app.use('/api/customer/portals',require('./routes/customerPortalRoutes').router);
app.use('/api/business/customer-portal',require('./routes/customerPortalRoutes').businessRouter);
app.use("/api/customer", require("./routes/customerRoutes").router);
app.use("/api/seller/demonstrations", require("./routes/demonstrationRoutes").staffRouter);
app.use("/api/seller", require("./routes/qoriSellerRoutes"));
app.use("/api/demonstrations", require("./routes/demonstrationRoutes").publicRouter);
app.get('/inscripcion/:token',rateLimit({keyPrefix:'seller-signup-qr',max:120,windowMs:60000}),async(req,res,next)=>{
  res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});
  try{res.redirect(302,await require('./services/sellerReferralQrService').resolve(req.params.token));}
  catch(error){if(error.status>=400&&error.status<500)res.status(410).type('html').send('<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Enlace de inscripción Qori</title><main><h1>Este QR ya no está disponible</h1><p>Pide a tu embajador un QR actualizado para continuar con la inscripción.</p></main></html>');else next(error);}
});
app.use("/api/public/seller-kit", require("./routes/sellerResourceRoutes").publicRouter);
app.use("/api/pense-en-ti", require("./routes/penseEnTiRoutes"));
app.use("/api/business/customer", require("./routes/customerRoutes").businessRouter);
app.use("/api/qr", qrRoutes);
app.use("/api/businesses", businessRoutes);
app.use("/api/games", gameRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/portal", portalRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/business/agenda-push", agendaPushRoutes);
app.use("/api/business/catalog-orders", require("./routes/catalogOrderRoutes").router);
app.use("/api/public/catalog-orders", require("./routes/catalogOrderRoutes").publicRouter);
app.use("/api/business/alliances", require("./routes/allianceRoutes").router);
app.use("/api/public/alliances", require("./routes/allianceRoutes").publicRouter);
app.use("/api/business", businessPortalRoutes);
app.use("/api/business/qr", businessQrRoutes);
app.use("/api/business/catalogs", smartCatalogRoutes);
app.use("/api/business/interactive-activations", interactiveActivationRoutes);
app.use("/api/business/lead-capture-activations", leadCaptureRoutes);
app.use("/api/business/digital-assets", digitalAssetRoutes);
app.use("/api/business/reward-passes", rewardPassRoutes);
app.use("/api/business/stamp-cards", require("./routes/stampCardRoutes").router);
app.use("/api/business/quotes", require("./routes/quoteRoutes").router);
app.use('/api/business/suppliers', require('./routes/supplierRoutes').router);
app.use('/api/public/suppliers', require('./routes/supplierRoutes').publicRouter);
app.use("/api/public/quotes", require("./routes/quoteRoutes").publicRouter);
app.use("/api/public/stamp-cards", require("./routes/stampCardRoutes").publicRouter);
app.use("/api/portal", affiliateRoutes);
app.use("/api", salesRoutes);
app.use("/api/public", publicGameRoutes);
app.use("/api/public", publicQrRoutes);
app.use("/api/public", publicAffiliateRoutes);
app.use("/api/public/points-catalogs", require("./routes/affiliateCatalogRoutes").publicRouter);
app.use("/api/public", publicSmartCatalogRoutes);
app.use("/api/public", packageSalesRoutes);
app.get("/api/public/rms-attachments/:publicToken", publicAttachmentDownload);
app.get("/api/public/reward-passes/:publicCode/pdf", rewardPassPublicReadLimit, publicRewardPassDownloadPdf);
app.get("/api/public/reward-passes/:publicCode", rewardPassPublicReadLimit, publicRewardPassGet);
app.post("/api/public/reward-passes/:publicCode/claim", rewardPassPublicClaimLimit, publicRewardPassClaim);
app.use("/api/payments", paymentRoutes);

app.use(blockRetiredPublicAssets);
app.use([
  "/academia-vendedores",
  "/cultivar-ventas",
  "/js/flipbook-turn.js",
  "/js/flipbook-zoom.js",
], portalWebAccessRequired);
app.use(express.static(qoriWebRoot, staticOptions));
app.use('/customer',express.static(path.join(projectRoot,'customer-web'),{
  setHeaders(res,file){setUtf8StaticHeaders(res,file);res.set('Cache-Control','no-cache');}
}));
function redirectLegacyValidator(req, res) {
  const target = new URL("/empresa/", `${req.protocol}://${req.get("host")}`);
  if (req.query.token) {
    target.searchParams.set("token", req.query.token);
  }
  res.redirect(302, `${target.pathname}${target.search}`);
}

app.get(["/validador", "/validador/", "/qr-validador", "/qr-validador/"], redirectLegacyValidator);
app.use("/demo", express.static(path.join(__dirname, "../..", "demo"), staticOptions));
app.get("/empresa/agenda-sw.js", (_req, res) => {
  res.set("Cache-Control", "no-cache, must-revalidate");
  res.sendFile("agenda-sw.js", { root: path.join(projectRoot, "empresa") });
});
app.use("/empresa", express.static(path.join(__dirname, "../..", "empresa"), staticOptions));
app.use("/admin", express.static(path.join(__dirname, "../..", "admin"), staticOptions));
app.use("/seller", express.static(path.join(projectRoot,"seller"), staticOptions));
app.use("/demostraciones", express.static(path.join(projectRoot,"demostraciones"), staticOptions));
app.use("/conoce-qori", express.static(path.join(projectRoot,"conoce-qori"), staticOptions));
app.use("/pense-en-ti", express.static(path.join(projectRoot,"pense-en-ti"), staticOptions));
app.use("/paquetes", express.static(path.join(__dirname, "../..", "paquetes"), staticOptions));
app.use("/terminos", express.static(path.join(__dirname, "../..", "terminos"), staticOptions));
app.use("/privacidad", express.static(path.join(__dirname, "../..", "privacidad"), staticOptions));
app.use("/campana-productos", express.static(path.join(__dirname, "../..", "campana-productos"), staticOptions));
app.use("/claim", express.static(path.join(__dirname, "../..", "claim")));
app.use("/carnet-afiliado", express.static(path.join(__dirname, "../..", "carnet-afiliado")));
app.use("/rp", express.static(path.join(__dirname, "../..", "reward-pass-public")));
app.use("/sellos", express.static(path.join(__dirname, "../..", "stamp-card-public")));
app.use("/alianzas", express.static(path.join(projectRoot,"alliance-public"), staticOptions));
app.use("/cotizacion", express.static(path.join(__dirname, "../..", "quote-public"), staticOptions));
app.use('/proveedores', express.static(path.join(projectRoot,'supplier-public'), staticOptions));
app.use("/trivia", express.static(path.join(__dirname, "../..", "trivia")));
app.use("/activacion", express.static(path.join(__dirname, "../..", "activacion")));
app.get(['/jugar/guardias-y-rufianes','/jugar/guardias-y-rufianes/'],(_req,res)=>{
  res.setHeader('Cache-Control','no-cache');res.sendFile('policias-online.html',{root:path.join(__dirname,'../..','activacion')});
});
app.use("/captura", express.static(path.join(__dirname, "../..", "captura")));
app.use("/smart-catalog", express.static(path.join(__dirname, "../..", "smart-catalog")));
app.use("/vendor/jsqr", express.static(path.dirname(require.resolve("jsqr"))));
app.use('/invitacion', express.static(path.join(projectRoot, 'invitacion'), {setHeaders(res,file){setUtf8StaticHeaders(res,file);res.set('Cache-Control','no-cache');}}));
app.get('/invitacion/:token', (_req,res) => {
  res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});
  res.sendFile('index.html', {root:path.join(projectRoot,'invitacion')});
});
app.get("/claim/:token", (_req, res) => {
  res.sendFile('index.html', { root: path.join(projectRoot, 'claim') });
});
app.get("/carnet-afiliado/:token", (_req, res) => {
  res.sendFile('index.html', { root: path.join(projectRoot, 'carnet-afiliado') });
});
app.get("/rp/:publicCode", (_req, res) => {
  res.sendFile('index.html', { root: path.join(projectRoot, 'reward-pass-public') });
});
app.get("/trivia/:slug", (_req, res) => {
  res.sendFile('index.html', { root: path.join(projectRoot, 'trivia') });
});
app.get("/activacion/:slug", (_req, res) => {
  res.sendFile('index.html', { root: path.join(projectRoot, 'activacion') });
});
app.get("/captura/:token", (_req, res) => {
  res.sendFile(path.join(__dirname, "../..", "captura", "index.html"));
});
app.get(["/c/:catalogSlug", "/c/:catalogSlug/:productSlug"], (_req, res) => {
  res.sendFile(path.join(__dirname, "../..", "smart-catalog", "index.html"));
});
app.get("/", (_req, res) => {
  res.set("Content-Type", "text/html; charset=utf-8");
  res.sendFile(path.join(qoriWebRoot, "index.html"));
});

app.use(errorHandler);

module.exports = { app };
