import React from 'react'; import { Link } from 'react-router-dom'; import './NotFoundPage.css';
export default function NotFoundPage(){return <main className="not-found"><p>ERROR 404</p><h1>This board is closed.</h1><span>The page you requested has no legal moves.</span><div><Link to="/">Return home</Link><Link to="/play/local">Play offline</Link></div></main>}
