const mongoose=require('mongoose');
const schema=new mongoose.Schema({_id:String,provider:String,binding:String,expiresAt:Date});
schema.index({expiresAt:1},{expireAfterSeconds:0});
module.exports=mongoose.model('OAuthAttempt',schema);
