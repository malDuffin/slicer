import Box3D from 'box3d.js';

const b3 = await Box3D();
console.log('version', b3.b3GetVersion());
console.log('bodyType keys', Object.keys(b3.b3BodyType));
const dyn = b3.b3BodyType.b3_dynamicBody;
const st = b3.b3BodyType.b3_staticBody;
console.log('dynamic type', dyn, 'value', dyn?.value, 'ctor', dyn?.constructor?.name, typeof dyn);
console.log('static type', st, 'value', st?.value);

const worldDef = b3.b3DefaultWorldDef();
console.log('default gravity', worldDef.gravity);
worldDef.gravity = [0, -10, 0];
worldDef.enableContinuous = true;
const world = b3.b3CreateWorld(worldDef);
console.log('world id', world);
console.log('world valid', b3.b3World_IsValid(world));

// Test numeric type assignment
{
  const bd = b3.b3DefaultBodyDef();
  console.log('default type', bd.type, 'value', bd.type?.value, 'keys', Object.keys(bd));
  bd.type = 2;
  console.log('after numeric 2', bd.type, 'value', bd.type?.value, typeof bd.type);
  bd.type = b3.b3BodyType.b3_dynamicBody;
  console.log('after enum', bd.type, 'value', bd.type?.value);
}

// Ground
{
  const gd = b3.b3DefaultBodyDef();
  gd.position = [0, 0, 0];
  const ground = b3.b3CreateBody(world, gd);
  b3.b3CreateBoxShape(ground, b3.b3DefaultShapeDef(), 10, 0.5, 10);
  console.log('ground', ground, 'type', b3.b3Body_GetType(ground), 'val', b3.b3Body_GetType(ground)?.value);
}

// Dynamic with enum
{
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_dynamicBody;
  bd.position = [0, 5, 0];
  const body = b3.b3CreateBody(world, bd);
  b3.b3CreateBoxShape(body, b3.b3DefaultShapeDef(), 0.25, 0.25, 0.25);
  console.log('enum body type', b3.b3Body_GetType(body), 'val', b3.b3Body_GetType(body)?.value);
  const pos = [0,0,0];
  for (let i = 0; i < 120; i++) b3.b3World_Step(world, 1/60, 4);
  b3.b3Body_GetPosition(pos, body);
  console.log('enum body after 2s y=', pos[1].toFixed(3), 'pos', pos);
}

// Dynamic with numeric 2 at create
{
  const bd = b3.b3DefaultBodyDef();
  bd.type = 2;
  bd.position = [1, 5, 0];
  const body = b3.b3CreateBody(world, bd);
  b3.b3CreateBoxShape(body, b3.b3DefaultShapeDef(), 0.25, 0.25, 0.25);
  console.log('num2 body type', b3.b3Body_GetType(body), 'val', b3.b3Body_GetType(body)?.value);
  const pos = [0,0,0];
  for (let i = 0; i < 120; i++) b3.b3World_Step(world, 1/60, 4);
  b3.b3Body_GetPosition(pos, body);
  console.log('num2 body after 2s y=', pos[1].toFixed(3));
}

// Create static then SetType enum
{
  const bd = b3.b3DefaultBodyDef();
  bd.position = [2, 5, 0];
  const body = b3.b3CreateBody(world, bd);
  b3.b3CreateBoxShape(body, b3.b3DefaultShapeDef(), 0.25, 0.25, 0.25);
  console.log('before SetType', b3.b3Body_GetType(body)?.value);
  b3.b3Body_SetType(body, b3.b3BodyType.b3_dynamicBody);
  b3.b3Body_SetAwake(body, true);
  console.log('after SetType enum', b3.b3Body_GetType(body)?.value);
  const pos = [0,0,0];
  for (let i = 0; i < 120; i++) b3.b3World_Step(world, 1/60, 4);
  b3.b3Body_GetPosition(pos, body);
  console.log('setType enum after 2s y=', pos[1].toFixed(3));
}

// Create static then SetType numeric
{
  const bd = b3.b3DefaultBodyDef();
  bd.position = [3, 5, 0];
  const body = b3.b3CreateBody(world, bd);
  b3.b3CreateBoxShape(body, b3.b3DefaultShapeDef(), 0.25, 0.25, 0.25);
  try {
    b3.b3Body_SetType(body, 2);
    console.log('SetType(2) ok, type val', b3.b3Body_GetType(body)?.value);
  } catch (e) {
    console.log('SetType(2) threw', e.message);
  }
  const pos = [0,0,0];
  for (let i = 0; i < 120; i++) b3.b3World_Step(world, 1/60, 4);
  b3.b3Body_GetPosition(pos, body);
  console.log('setType num after 2s y=', pos[1].toFixed(3));
}

// Hull
{
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_dynamicBody;
  bd.position = [4, 5, 0];
  const body = b3.b3CreateBody(world, bd);
  const hx=0.1, hy=0.2, hz=0.1;
  const flat = [
    -hx,-hy,-hz, hx,-hy,-hz, hx,-hy,hz, -hx,-hy,hz,
    -hx,hy,-hz, hx,hy,-hz, hx,hy,hz, -hx,hy,hz,
  ];
  const hull = b3.b3CreateHull(flat);
  console.log('hull', hull, hull && typeof hull.delete);
  if (hull) {
    b3.b3CreateHullShape(body, b3.b3DefaultShapeDef(), hull);
    b3.b3DestroyHull(hull);
  }
  const pos = [0,0,0];
  for (let i = 0; i < 120; i++) b3.b3World_Step(world, 1/60, 4);
  b3.b3Body_GetPosition(pos, body);
  console.log('hull body after 2s y=', pos[1].toFixed(3), 'mass', b3.b3Body_GetMass(body));
}

// Test GetPosition out-param
{
  const bd = b3.b3DefaultBodyDef();
  bd.type = b3.b3BodyType.b3_dynamicBody;
  bd.position = [0, 2, 0];
  const body = b3.b3CreateBody(world, bd);
  b3.b3CreateBoxShape(body, b3.b3DefaultShapeDef(), 0.2, 0.2, 0.2);
  const pos = [0,0,0];
  const ret = b3.b3Body_GetPosition(pos, body);
  console.log('GetPosition ret', ret, 'out', pos);
  const lin = [0,0,0];
  b3.b3Body_GetLinearVelocity(lin, body);
  console.log('linvel', lin);
}

b3.b3DestroyWorld(world);
console.log('done');
