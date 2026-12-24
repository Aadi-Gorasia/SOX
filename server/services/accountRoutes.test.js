const test = require('node:test');
const assert = require('node:assert/strict');
const express = require('express');
const http = require('node:http');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Session = require('../models/Session');
const router = require('../routes/users');

test('registration validates before database access and membership failures return a response', async t => {
  const oldSecret = process.env.JWT_SECRET;
  const oldFindOne = User.findOne, oldFindById = User.findById, oldSessionExists = Session.exists;
  process.env.JWT_SECRET = 'account-routes-test-only';
  let queried = false;
  User.findOne = async () => { queried = true; return null; };
  User.findById = () => ({ select: async () => { throw new Error('database unavailable'); } });
  Session.exists = async () => true;
  const app = express(); app.use(express.json()); app.use('/users', router);
  const server = http.createServer(app);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => { User.findOne = oldFindOne; User.findById = oldFindById; Session.exists = oldSessionExists; if (oldSecret === undefined) delete process.env.JWT_SECRET; else process.env.JWT_SECRET = oldSecret; await new Promise(resolve => server.close(resolve)); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const invalid = await fetch(`${base}/users/register`, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({ username:'Aadi', email:'invalid', password:'longpassword' }) });
  assert.equal(invalid.status, 400); assert.equal(queried, false);
  const token = jwt.sign({user:{id:'000000000000000000000001'},sid:'000000000000000000000099',type:'access'}, process.env.JWT_SECRET);
  const membership = await fetch(`${base}/users/membership`, { headers:{'x-auth-token':token} });
  assert.equal(membership.status, 503);
  assert.match((await membership.json()).msg, /try again/i);
});
