//react-select on the page's tokens; pair it with menuPortalTarget={document.body} so a panel can't clip the menu
export const selectStyles={
    menuPortal:base=>({...base,zIndex:1000}),
    control:(base,state)=>({...base,minHeight:44,backgroundColor:"var(--color-bg)",
        borderColor:state.isFocused ? "var(--color-accent)" : "var(--color-border-strong)",
        boxShadow:state.isFocused ? "0 0 0 1px var(--color-accent)" : "none",
        "&:hover":{borderColor:"var(--color-accent)"},
        //disabled (e.g. the form's neighbourhood before a place is picked): dimmed rather than react-select's light grey
        ...(state.isDisabled && {opacity:0.6})}),
    placeholder:base=>({...base,color:"var(--color-text-muted)"}),
    input:base=>({...base,color:"var(--color-text)"}),
    singleValue:base=>({...base,color:"var(--color-text)"}),
    menu:base=>({...base,backgroundColor:"var(--color-bg-elevated)",border:"1px solid var(--color-border-strong)"}),
    option:(base,state)=>({...base,color:"var(--color-text)",
        backgroundColor:state.isFocused ? "var(--color-bg-elevated-2)" : "transparent"}),
    multiValue:base=>({...base,backgroundColor:"var(--color-bg-elevated-2)",borderRadius:999}),
    multiValueLabel:base=>({...base,color:"var(--color-text)",paddingLeft:10}),
    multiValueRemove:base=>({...base,color:"var(--color-text-muted)",borderRadius:999,
        "&:hover":{backgroundColor:"var(--color-bg-elevated)",color:"var(--color-text)"}}),
    indicatorSeparator:base=>({...base,backgroundColor:"var(--color-border-strong)"}),
    dropdownIndicator:base=>({...base,color:"var(--color-text-muted)"}),
    clearIndicator:base=>({...base,color:"var(--color-text-muted)"}),
    noOptionsMessage:base=>({...base,color:"var(--color-text-muted)"})
};

//the property form's selects: the same look, with the container sized by the step (e.g. {width:"50%"})
export const formSelectStyles=(container)=>({
    ...selectStyles,
    container:base=>({...base,...container})
});
