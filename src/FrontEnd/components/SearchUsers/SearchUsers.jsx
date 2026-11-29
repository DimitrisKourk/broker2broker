import TextInputComponent from "../TextInputComponent/TextInputComponent";
import { useTranslation } from "react-i18next"
import { useAssociates } from "../AssociatesContext/AssociatesContext";
import { useState } from "react";
import UserCardGrid from "../UserCardGrid/UserCardGrid";
import "./SearchUsers.css"

function SearchUsers() {
    const context=useAssociates();
    const { t } = useTranslation();
    const [businessName,setBusinessName]=useState("");
    const handleBusinessNameChange=(e)=>{
        setBusinessName(e.target.value);
    }
  return (
    <div className="search-users-wrapper">
      <div className="search-users-title">{t('users.findUsers')}</div>
        <div className="search-bar"> 
          <TextInputComponent mode="text" label={t('users.businessName')} inputId="businessName" value={businessName} onChange={handleBusinessNameChange}/>
          <button onClick={()=>{context.searchUsers(businessName)}}>{t('common.search')}</button>
        </div>
        <UserCardGrid users={context.users} cardsPerRow={3}/>
    </div>
  )
}

export default SearchUsers