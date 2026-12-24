import React, { useContext, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import './MembershipPage.css';
const API = process.env.REACT_APP_API_URL || '';
export default function MembershipPage() {
 const { token } = useContext(AuthContext); const [data,setData]=useState(null); const [message,setMessage]=useState('');
 useEffect(()=>{if(!token)return;const controller=new AbortController();fetch(`${API}/api/users/membership`,{headers:{'x-auth-token':token},signal:controller.signal}).then(r=>{if(!r.ok)throw new Error('Could not load membership details.');return r.json()}).then(setData).catch(error=>{if(error.name!=='AbortError')setMessage('Could not load membership details.')});return()=>controller.abort()},[token]);
 const plus=data?.membership?.plan==='plus'&&data?.membership?.status==='active';
 return <main className="membership-page"><section className="membership-hero"><p>SOX PLUS</p><h1>See the game beneath the move.</h1><span>Explore your games and improve with engine reviews.</span></section><section className="plans"><article><p className="plan-tag">FREE</p><h2>Keep playing</h2><strong>₹0</strong><ul><li>Ranked, friend, and offline games</li><li>Puzzles</li><li>3 fresh engine reviews each day</li><li>Move-quality report</li></ul></article><article className="plan-featured"><p className="plan-tag">SOX PLUS</p><h2>Coming later</h2><p>We're planning more ways to explore your games. Membership details will be announced when they're ready.</p><button disabled>{plus?'SOX Plus active':'Not available yet'}</button></article></section><p className="membership-note">{message || (data && !plus ? `${data.reviewsUsed}/${data.reviewLimit} new reviews used today.` : 'You can keep playing and reviewing games with the free plan.')}</p><Link to="/play">Explore games</Link></main>;
}
