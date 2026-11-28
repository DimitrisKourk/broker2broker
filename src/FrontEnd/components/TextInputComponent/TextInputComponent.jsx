import './TextInputComponent.css'
//maxLength and autoComplete are optional: left out, the input behaves as before
function TextInputComponent({mode,label,inputId,handler,value,maxLength,autoComplete}) {

  return (
  <div className='text-input-component'>
    <div className="input-field">
      <input id={inputId} type="text" inputMode={mode} placeholder={label} value={value} onChange={handler()} maxLength={maxLength} autoComplete={autoComplete}/>
      <label htmlFor={inputId}>{label}</label>
      <div className="border-bottom"></div>
    </div>
  </div>
  )
}

export default TextInputComponent