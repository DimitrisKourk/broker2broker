import { useRef } from 'react'
import { useTranslation } from 'react-i18next'
import './TextInputComponent.css'
//always controlled: an unset value shows as empty. maxLength and autoComplete are optional. The X shows while there's
//text and empties the field as an onChange with an empty value, which is all the handlers here read
function TextInputComponent({mode,label,inputId,onChange,value,maxLength,autoComplete}) {
  const { t } = useTranslation();
  const inputRef=useRef(null);
  const text=value ?? "";

  const handleClear=()=>{
    onChange({target:{value:""}});
    inputRef.current?.focus();
  }

  return (
  <div className='text-input-component'>
    <div className="input-field">
      <input ref={inputRef} id={inputId} type="text" inputMode={mode} placeholder={label} value={text} onChange={onChange} maxLength={maxLength} autoComplete={autoComplete}/>
      <label htmlFor={inputId}>{label}</label>
      <div className="border-bottom"></div>
      {text!=="" &&
        <button type="button" className="text-input-clear" aria-label={`${t('common.clear')}: ${label}`} onClick={handleClear}>
          <span aria-hidden="true">×</span>
        </button>}
    </div>
  </div>
  )
}

export default TextInputComponent
