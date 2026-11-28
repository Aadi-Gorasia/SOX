import React from 'react';
import {render,screen} from '@testing-library/react';
import {MemoryRouter,Routes,Route,useLocation} from 'react-router-dom';
import {AuthContext} from '../context/AuthContext';
import PrivateRoute from './PrivateRoute';
function Destination(){const location=useLocation();return <p>{location.state?.from}</p>}
test('router upgrade preserves the private invitation through sign-in redirect',()=>{
 render(<AuthContext.Provider value={{isAuthenticated:false,loading:false}}><MemoryRouter initialEntries={['/game/invite?source=friend']}><Routes><Route path="/game/:id" element={<PrivateRoute><p>Game</p></PrivateRoute>}/><Route path="/login" element={<Destination/>}/></Routes></MemoryRouter></AuthContext.Provider>);
 expect(screen.getByText('/game/invite?source=friend')).toBeInTheDocument();
});
