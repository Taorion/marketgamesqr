const {z}=require('zod'),crypto=require('node:crypto'),{validate}=require('../utils/validators');
const service=require('../services/chaseOnlineService'),{onlineTicket}=require('../services/chaseLiveService');
const C=require('../../../activacion/policias-core');
const schema=z.object({action:z.enum(['create','join','resume','state','ready','start','restart','input','leave','scenario','capacity','team','duration']),
 layout_revision:z.number().int().min(2).max(6).optional(),guest_token:z.string().min(20).max(1000),alias:z.string().trim().min(1).max(16).optional(),visibility:z.enum(['public','private']).optional(),
 duration_seconds:z.union([z.literal(60),z.literal(120),z.literal(180),z.literal(240),z.literal(300)]).optional(),
 player_limit:z.number().int().min(2).max(8).optional(),team:z.enum(['police','thief']).optional(),scenario_id:z.enum(C.WORLDS.map(w=>w.id)).optional(),
 code:z.string().trim().toUpperCase().regex(/^[A-Z2-9]{6}$/).optional(),ready:z.boolean().optional(),room_id:z.string().uuid().optional(),round_id:z.string().uuid().optional(),
 seq:z.number().int().min(0).max(Number.MAX_SAFE_INTEGER).optional(),x:z.number().min(-1).max(1).optional(),y:z.number().min(-1).max(1).optional()});
const handle=fn=>async(req,res,next)=>{try{res.setHeader('Cache-Control','no-store');res.json(await fn(req));}catch(e){next(e);}};
const session=handle(()=>service.guest());
const list=handle(req=>service.list(validate(z.object({layout_revision:z.coerce.number().int().min(2).max(6).optional(),page:z.coerce.number().int().min(0).max(100).optional(),scenario:z.enum(C.WORLDS.map(w=>w.id)).optional(),status:z.enum(['waiting','running','countdown']).optional()}),req.query)));
const watch=handle(async req=>{const room=await service.watch(validate(z.string().uuid(),req.params.id),validate(z.coerce.number().int().min(2).max(6).default(2),req.query.layout_revision));return {room,live:onlineTicket(room,crypto.randomUUID(),'spectator')};});
const action=handle(async req=>{const body=validate(schema,req.body),id=service.authenticate(body.guest_token),result=await service.act(id,body);if(result.room)result.live=onlineTicket(result.room,id,'player');return result;});
module.exports={session,list,watch,action};
