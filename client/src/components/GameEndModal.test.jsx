import React from 'react';
import {render,screen,fireEvent,within} from '@testing-library/react';
import {MemoryRouter} from 'react-router-dom';
import {vi} from 'vitest';
import GameEndModal from './GameEndModal';
test('result dialog focuses, traps Tab, closes on Escape and restores focus',()=>{
 const opener=document.createElement('button');document.body.append(opener);opener.focus();
 const close=vi.fn();const {unmount}=render(<MemoryRouter><GameEndModal result={{winner:'D',players:[]}} onClose={close} onNewGame={()=>{}}/></MemoryRouter>);
 const buttons=within(screen.getByRole('dialog')).getAllByRole('button');expect(buttons[0]).toHaveFocus();
 fireEvent.keyDown(document,{key:'Tab',shiftKey:true});expect(buttons[buttons.length-1]).toHaveFocus();
 fireEvent.keyDown(document,{key:'Tab'});expect(buttons[0]).toHaveFocus();
 fireEvent.keyDown(document,{key:'Escape'});expect(close).toHaveBeenCalledTimes(1);
 unmount();expect(opener).toHaveFocus();opener.remove();
});
