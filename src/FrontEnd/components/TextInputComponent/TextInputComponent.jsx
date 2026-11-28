
import './TextInputComponent.css'
//always controlled: an unset value shows as empty. maxLength and autoComplete are optional
function TextInputComponent({mode,label,inputId,onChange,value,maxLength,autoComplete}) {

  return (
  <div className='text-input-component'>
    <div className="input-field">
      <input id={inputId} type="text" inputMode={mode} placeholder={label} value={value ?? ""} onChange={onChange} maxLength={maxLength} autoComplete={autoComplete}/>
      <label htmlFor={inputId}>{label}</label>
      <div className="border-bottom"></div>
    </div>
  </div>
  )
}

export default TextInputComponent
