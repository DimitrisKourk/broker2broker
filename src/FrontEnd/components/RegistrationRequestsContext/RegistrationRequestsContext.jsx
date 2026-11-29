
import { useState,useContext, createContext,useEffect } from "react";
import i18n from "../../i18n";
import { apiFetch } from "../../utils/apiClient";
const RegistrationRequestsContext = createContext(null);

const RegistrationRequestsProvider = ({ children }) => {

    const [requests,setRequests]=useState([]);
    const [category,setCategory]=useState('pending')
    const [url,setUrl]=useState("/api/user/admin/pending-registration-requests")
    const [loading,setLoading]=useState(false);
    const [refreshKey,setRefreshKey]=useState(0);
    //re-fetches the current category, e.g. after a request has been approved/declined
    const refresh=()=>setRefreshKey(key=>key+1);
    useEffect(()=>{
        setLoading(true);
        apiFetch(url)
        .then(res=>{
            if (res.isAuthenticated !== false){
                setRequests(res.requests ?? []);
            }
            setLoading(false);
        })
        .catch((e)=>{
            alert(i18n.t('admin.fetchError', {error: String(e)}));
            setLoading(false);
        })
    },[category,url,refreshKey])



    return (
        <RegistrationRequestsContext.Provider value={{category,requests,loading,url,setCategory,setRequests,setLoading,setUrl,refresh}}>
            {children}
        </RegistrationRequestsContext.Provider>
    );

};

export default RegistrationRequestsProvider;

export const UseRegistrationRequests=()=> {
    return useContext(RegistrationRequestsContext);
}