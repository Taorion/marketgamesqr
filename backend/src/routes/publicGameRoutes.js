const express = require("express");
const { cacheBusinessResponse } = require("../middleware/businessResponseCache");
const { rateLimit } = require("../middleware/rateLimit");
const {
  createMotoRewardQr,
  createDemoQr,
  createProductPreferenceQr,
  createPublicCampaignLeadQr,
} = require("../controllers/publicGameController");
const {
  publicGetTrivia,
  publicSubmitTrivia,
} = require("../controllers/triviaController");
const {
  publicComplete: publicCompleteInteractiveActivation,
  publicDownload: publicDownloadInteractiveActivationAsset,
  publicGet: publicGetInteractiveActivation,
  publicStart: publicStartInteractiveActivation,
} = require("../controllers/interactiveActivationController");
const {
  publicDownload: publicDownloadLeadCapture,
  publicGet: publicGetLeadCapture,
  publicSubmit: publicSubmitLeadCapture,
} = require("../controllers/leadCaptureController");

const router = express.Router();
const onlineChase=require('../controllers/chaseOnlineController');
const onlineIp=req=>req.ip||req.socket?.remoteAddress||'unknown';
router.post('/chase-online/session',rateLimit({keyPrefix:'chase-guest',max:30,windowMs:3600_000,keyFromRequest:onlineIp}),onlineChase.session);
router.get('/chase-online/rooms',rateLimit({keyPrefix:'chase-directory',max:360,windowMs:60_000,keyFromRequest:onlineIp}),onlineChase.list);
router.get('/chase-online/rooms/:id/watch',rateLimit({keyPrefix:'chase-watch',max:600,windowMs:60_000,keyFromRequest:onlineIp}),onlineChase.watch);
router.post('/chase-online/action',rateLimit({keyPrefix:'chase-online',max:1800,windowMs:60_000,keyFromRequest:onlineIp}),onlineChase.action);

const publicReadLimit = rateLimit({ keyPrefix: "public-game-read", max: 240, windowMs: 15 * 60_000 });
const publicActionLimit = rateLimit({ keyPrefix: "public-game-action", max: 60, windowMs: 15 * 60_000 });
const publicDownloadLimit = rateLimit({ keyPrefix: "public-game-download", max: 30, windowMs: 15 * 60_000 });
const publicReadCache = cacheBusinessResponse({
  keyPrefix: "public-game",
  ttlMs: 120_000,
  maxBytes: 512 * 1024,
  businessIdFromReq: () => "public",
});

router.post("/moto-pescuezo/qr", publicActionLimit, createMotoRewardQr);
router.post("/demo/:type/qr", publicActionLimit, createDemoQr);
router.post("/product-preferences/qr", publicActionLimit, createProductPreferenceQr);
router.post("/campaigns/:businessSlug/:campaignSlug/lead-qr", publicActionLimit, createPublicCampaignLeadQr);
router.get("/trivias/:slug", publicReadLimit, publicReadCache, publicGetTrivia);
router.post("/trivias/:slug/attempts", publicActionLimit, publicSubmitTrivia);
router.get('/invitations/:token', publicReadLimit, async (req,res,next) => {
  res.set({'Cache-Control':'private, no-store','Referrer-Policy':'no-referrer','X-Robots-Tag':'noindex, nofollow'});
  try { res.json(await require('../services/personalInvitationService').getPersonalInvitation(req.params.token)); } catch(error) { next(error); }
});
router.get("/activations/:slug", publicReadLimit, publicReadCache, publicGetInteractiveActivation);
router.post("/activations/:slug/participants", publicActionLimit, publicStartInteractiveActivation);
router.post("/activations/:slug/complete", publicActionLimit, publicCompleteInteractiveActivation);
// A shared family Wi-Fi must support eight concurrent players (2 input requests/s each).
router.post('/activations/:slug/chase', rateLimit({ keyPrefix: 'chase-room', max: 1800, windowMs: 60_000 }), require('../controllers/chaseController').action);
router.post("/activations/:slug/summit", rateLimit({ keyPrefix: 'summit-race', max: 1800, windowMs: 60_000 }), require('../controllers/summitRaceController').action);
router.get("/activations/download/:downloadToken", publicDownloadLimit, publicDownloadInteractiveActivationAsset);
router.get("/lead-captures/:token", publicReadLimit, publicReadCache, publicGetLeadCapture);
router.post("/lead-captures/:token/submissions", publicActionLimit, publicSubmitLeadCapture);
router.get("/lead-captures/download/:downloadToken", publicDownloadLimit, publicDownloadLeadCapture);

module.exports = router;
