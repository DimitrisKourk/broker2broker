import { useEffect } from "react";
import { useTranslation } from "react-i18next"
import { useProfile } from "../UserProfileContext/UserProfileContext"
function AssociationStatus() {
    const context=useProfile();
    const { t } = useTranslation();
    useEffect(()=>{
        context.getAssociationStatus()
        //context isn't memoized by UserProfileProvider (a new object every render), so adding it
        //here would refetch in a loop once getAssociationStatus() sets state - fetch once on mount only
        // eslint-disable-next-line react-hooks/exhaustive-deps
    },[])
  return (
    <div>
        {context.associationStatus.associates && <h3>{t('association.associates')}<button onClick={()=>{context.deleteAssociation()}}>{t('association.remove')}</button></h3>}
        
         {(!context.associationStatus.associates && !context.associationStatus.associationRequest)
            && <button onClick={()=>{context.sendAssociationRequest()}}>{t('association.sendRequest')}</button>}
        
        {(context.associationStatus.associationRequest && context.associationStatus.userIs==='sender') && 
            <h3>{t('association.pending')} <button onClick={()=>{context.cancelAssociationRequest()}}>{t('common.cancel')}</button></h3>}

        {(context.associationStatus.associationRequest && context.associationStatus.userIs==='receiver') && 
            <h3>{t('association.request')} <button onClick={()=>{context.acceptAssociationRequest()}}>{t('association.accept')}</button><button onClick={()=>{context.declineAssociationRequest()}}>{t('association.decline')}</button></h3>}
    </div>

  )
}

export default AssociationStatus