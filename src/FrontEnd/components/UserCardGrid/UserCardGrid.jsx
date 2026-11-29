import UserCard from "../UserCard/UserCard"
import { useTranslation } from "react-i18next"
import"./UserCardGrid.css"

function UserCardGrid({users,cardsPerRow}) {
    const usersNumber=users.length;
    const { t } = useTranslation();
  return (
    <div className="user-grid-wrapper">
      <h3>{t('users.found', {count: usersNumber})}</h3>
      
      <div className="user-card-grid">
        {usersNumber>0 ? users.map((userData,index)=>(<UserCard key={userData.user_id} user={userData} cardsPerRow={cardsPerRow}/>)):<div>{t('users.noneFound')}</div>}
      </div>
    </div>
  )
}

export default UserCardGrid