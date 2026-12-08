import { useEffect, useRef, useState } from 'react';
import './slidingMenu.css';

//matches the slide-shut animation in slidingMenu.css
const CLOSE_MS=160;

//a react-select menu that slides open and shut. react-select unmounts its menu as soon as it closes, so the menu
//is held open ("closing") for the length of the roll-up before it goes. Spread the result into the <Select>
//(it sets menuIsOpen, onMenuOpen, onMenuClose and classNames.menu)
const useSlidingMenu=()=>{
    const [state,setState]=useState("closed");
    const timer=useRef(null);
    useEffect(()=>()=>clearTimeout(timer.current),[]);

    return {
        menuIsOpen:state!=="closed",
        onMenuOpen:()=>{
            clearTimeout(timer.current);
            setState("open");
        },
        onMenuClose:()=>{
            clearTimeout(timer.current);
            if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){ setState("closed"); return; }
            setState("closing");
            timer.current=setTimeout(()=>setState("closed"),CLOSE_MS);
        },
        classNames:{menu:()=>`sliding-menu${state==="closing" ? " closing" : ""}`}
    };
}

export {useSlidingMenu};
