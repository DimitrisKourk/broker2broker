import { useEffect,useRef } from "react";
import { useTranslation } from "react-i18next"
import { useAuth } from "../../../components/AuthContext/AuthContext"
import { useProfile } from "../../../components/UserProfileContext/UserProfileContext";
import { useParams } from "react-router";
import AssociationStatus from "../../../components/AssociationStatus/AssociationStatus";
import ProfileSettingsButtonModal from "../../../components/ProfileSettingsButtonModal/ProfileSettingsButtonModal";
import "./ProfilePage.css"
import PropertiesCounter from "../../../components/PropertiesCounter/PropertiesCounter";
import PropertyCardGrid from "../../../components/PropertyCardGrid/PropertyCardGrid";
import ProfilePicture from "../../../components/ProfilePicture/ProfilePicture";
import { UsePropertyCardGrid } from "../../../components/PropertyCardGridContext/PropertyCardGridContext";
function MyProfilePage() {
    const auth=useAuth();
    const { t } = useTranslation();
    const context=useProfile();
    const {user}=useParams();
    useEffect(()=>{
        context.getUserData(user,false)
        //context isn't memoized by UserProfileProvider (a new object every render), so adding it
        //here would refetch in a loop once getUserData() sets state - only re-run on user change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[user])

  return (
    <div className="my-profile-page">
        {context.user.user_id ? 
            <div>
                <div className="profile-page-business-name">{context.user.business_name}</div>
                <div className="profile-page-name">{context.user.name} {context.user.surname}</div>
                <div className="profile-page-area">{context.user.area_of_operation}</div>
                <PropertiesCounter  userId={context.user.user_id} totalCounter={true} forSaleCounter={true} rentalsCounter={true}/>
                {auth.user.username!==user?<AssociationStatus/>:null}
                <ProfileSettingsButtonModal/>
            </div>
        :<h2>{t('common.notFound')}</h2>}
        
    </div>

  )
}

function ProfilePage() {
    const auth=useAuth();
    const { t } = useTranslation();
    const context=useProfile();
    const {user}=useParams();
    useEffect(()=>{
        context.getUserData(user,true);
        //context isn't memoized by UserProfileProvider (a new object every render), so adding it
        //here would refetch in a loop once getUserData() sets state - only re-run on user change
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[user])

    //after a property is saved, re-fetch the list in place (no loading state, so the cards don't blank);
    //the first render is left to the fetch above
    const {version}=UsePropertyCardGrid();
    const seenVersion=useRef(version);
    const profileUserId=context.user.user_id;
    useEffect(()=>{
        if(version===seenVersion.current) return;
        seenVersion.current=version;
        if(profileUserId) context.getUserProperties(profileUserId);
        //context left out for the same reason as above
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[version])

  return (
    <div className="profile-page">
        {context.user.user_id? 
            <>
                <div className="profile-top-wrapper">
                    <ProfilePicture userId={context.user.user_id}/>
                    <div className="user-details">
                        <div className="profile-page-business-name">{context.user.business_name}</div>
                        <div className="profile-page-name">{context.user.name} {context.user.surname}</div>
                        <div className="profile-page-area">{context.user.area_of_operation}</div>
                    </div>
                </div>
                <PropertiesCounter userId={context.user.user_id} totalCounter={true} forSaleCounter={true} rentalsCounter={true}/>
                {auth.user.username!==user?<AssociationStatus/>:null}
                <h3>{t('profile.userProperties')}</h3>
                <PropertyCardGrid properties={context.properties} loading={context.propertiesLoading}/>
            </>
        :<h2>{t('common.notFound')}</h2>}
        
        
    </div>

  )
}

export  {MyProfilePage,ProfilePage}