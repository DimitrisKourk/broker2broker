import { useId, useState } from "react";
import { useTranslation } from "react-i18next";
import "./PropertyLayoutToggle.css";

//tile layouts a property list can switch between; the styles live in PropertyCardGrid.css (wide cards also render extra details)
const LAYOUTS = ['grid', 'list', 'wide'];
const LAYOUT_STORAGE_KEY = 'propertyGridLayout';

function readStoredLayout(){
  try {
    const stored = localStorage.getItem(LAYOUT_STORAGE_KEY);
    return LAYOUTS.includes(stored) ? stored : 'grid';
  } catch {
    return 'grid';
  }
}

//the chosen layout, remembered across pages and visits so every property list opens the same way
// eslint-disable-next-line react-refresh/only-export-components
export function usePropertyLayout(){
  const [layout, setLayout] = useState(readStoredLayout);
  const changeLayout = (next) => {
    setLayout(next);
    try { localStorage.setItem(LAYOUT_STORAGE_KEY, next); } catch { /* storage unavailable: keep it for this page only */ }
  };
  return [layout, changeLayout];
}

const LAYOUT_ICONS = {
  grid: (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
      <rect x="1" y="1" width="6" height="6" rx="1"/><rect x="9" y="1" width="6" height="6" rx="1"/>
      <rect x="1" y="9" width="6" height="6" rx="1"/><rect x="9" y="9" width="6" height="6" rx="1"/>
    </svg>
  ),
  list: (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
      <rect x="1" y="1" width="5" height="4" rx="1"/><rect x="7.5" y="2" width="7.5" height="2" rx="1"/>
      <rect x="1" y="6" width="5" height="4" rx="1"/><rect x="7.5" y="7" width="7.5" height="2" rx="1"/>
      <rect x="1" y="11" width="5" height="4" rx="1"/><rect x="7.5" y="12" width="7.5" height="2" rx="1"/>
    </svg>
  ),
  wide: (
    <svg aria-hidden="true" xmlns="http://www.w3.org/2000/svg" width="18" height="18" fill="currentColor" viewBox="0 0 16 16">
      <rect x="1" y="1" width="8" height="6" rx="1"/><rect x="10" y="1.5" width="5" height="1.5" rx="0.75"/><rect x="10" y="4.5" width="4" height="1.5" rx="0.75"/>
      <rect x="1" y="9" width="8" height="6" rx="1"/><rect x="10" y="9.5" width="5" height="1.5" rx="0.75"/><rect x="10" y="12.5" width="4" height="1.5" rx="0.75"/>
    </svg>
  ),
};

//segmented control: one radio per layout, the icon is the visible label
function PropertyLayoutToggle({layout, onChange}) {
  const { t } = useTranslation();
  const name = useId();
  return (
    <fieldset className="property-layout-toggle">
      <legend className="visually-hidden">{t('property.layout.label')}</legend>
      {LAYOUTS.map((option)=>(
        <label key={option} className="property-layout-option" title={t(`property.layout.${option}`)}>
          <input
            type="radio"
            name={name}
            value={option}
            checked={layout===option}
            onChange={()=>onChange(option)}
            className="visually-hidden"
          />
          {LAYOUT_ICONS[option]}
          <span className="visually-hidden">{t(`property.layout.${option}`)}</span>
        </label>
      ))}
    </fieldset>
  )
}

export default PropertyLayoutToggle
