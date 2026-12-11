import { useEffect, useRef, useState } from 'react';
import './slidingMenu.css';

//matches the slide-shut animation in slidingMenu.css
const CLOSE_MS=160;

//the menus rolling up right now, each with a function that removes it at once
const closing=new Set();

//a react-select menu that slides open and shut. react-select unmounts its menu as soon as it closes, so the menu
//is held open ("closing") for the length of the roll-up before it goes. Spread the result into the <Select>
//(it sets menuIsOpen, onMenuOpen, onMenuClose and classNames.menu)
const useSlidingMenu=()=>{
    const [state,setState]=useState("closed");
    //read in onMenuClose, which can run again before a re-render
    const stateRef=useRef(state);
    stateRef.current=state;
    const timer=useRef(null);
    const finish=useRef(null);
    useEffect(()=>()=>{
        clearTimeout(timer.current);
        closing.delete(finish.current);
    },[]);

    return {
        menuIsOpen:state!=="closed",
        //a menu opening drops any other still rolling up: next to its own (e.g. the dropdown just above), it read
        //as this menu showing in the wrong place for a moment
        onMenuOpen:()=>{
            clearTimeout(timer.current);
            closing.delete(finish.current);
            closing.forEach(close=>close());
            stateRef.current="open";
            setState("open");
        },
        //react-select also calls this on every blur, menu open or not; only an open menu rolls up, or picking an
        //option and then clicking elsewhere would bring the closed menu back to play the roll-up again
        onMenuClose:()=>{
            if(stateRef.current!=="open") return;
            stateRef.current="closing";
            clearTimeout(timer.current);
            if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){ stateRef.current="closed"; setState("closed"); return; }
            setState("closing");
            const finishNow=()=>{
                clearTimeout(timer.current);
                closing.delete(finishNow);
                stateRef.current="closed";
                setState("closed");
            };
            finish.current=finishNow;
            closing.add(finishNow);
            timer.current=setTimeout(finishNow,CLOSE_MS);
        },
        classNames:{menu:()=>`sliding-menu${state==="closing" ? " closing" : ""}`}
    };
}

export {useSlidingMenu};
