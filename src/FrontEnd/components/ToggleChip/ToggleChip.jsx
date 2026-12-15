import "./ToggleChip.css";

//an on/off choice where the word itself is the button: the real checkbox stays for keyboard and screen readers, visually hidden
const ToggleChip = ({ label, isChecked, onToggle }) => {
  return (
    <label className="toggle-chip">
      <input type="checkbox" className="visually-hidden" checked={isChecked} onChange={onToggle}/>
      {label}
    </label>
  );
};

export default ToggleChip;
