import {BrowserRouter, Route, Routes, useLocation} from 'react-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import B2BMain from "../B2BMain/B2BMain.jsx";
import About from "../About/About.jsx";
import UserLogin from "../UserLogin/UserLogin";
import NavBarLandingPage from '../../components/NavBarLandingPage/NavBarLandingPage.jsx';
import Pricing from "../Pricing/Pricing.jsx";
import AuthProvider from "../../components/AuthContext/AuthContext";
import PropertyCardGridProvider from "../../components/PropertyCardGridContext/PropertyCardGridContext";
import PrivateRoute from "../../components/PrivateRoute/PrivateRoute";
import Home from "../Home/Home";
import Search from "../Search/Search";
import './App.css'
import SiteFooter from '../../components/SiteFooter/SiteFooter.jsx';
import UserRegister from "../UserRegister/UserRegister";
import AdminRoute from "../../components/AdminRoute/AdminRoute";
import RegistrationRequests from "../../components/RegistrationRequests/RegistrationRequests";
import AdminUsers from "../../components/AdminUsers/AdminUsers";
import MyAccessZone from "../../components/MyAccessZone/MyAccessZone";
import { AdminLayout } from "../Admin/Admin.jsx";
import AdminDashboard from "../../components/AdminDashboard/AdminDashboard";
import UnauthorizedArea from "../../components/UnauthorizedArea/UnauthorizedArea";
import {MyProfile,UserProfile} from '../Profile/Profile.jsx';
import Properties from "../Properties/Properties.jsx" 
import MyProperties from '../Properties/MyProperties/MyProperties.jsx';
import Associates from '../Profile/Associates/Associates.jsx';
import {ProfilePage, MyProfilePage } from '../Profile/ProfilePage/ProfilePage.jsx'
import AssociatesProperties from '../Properties/AssociatesProperties/AssociatesProperties.jsx';
import FavouriteProperties from '../Properties/FavouriteProperties/FavouriteProperties.jsx';
import { ApprovalPending, NoActivePlan, RegistrationRequestDeclined, Restricted } from '../../components/RoleBasedRoutes/RoleBasedRoutes.jsx';
import AuthPortal from '../AuthPortal/AuthPortal.jsx';
import ApprovalPendingPage from '../ApprovalPending/ApprovalPending.jsx';
import RegistrationDeclinedPage from '../RegistrationDeclined/RegistrationDeclined.jsx';
import NoActivePlanPage from '../NoActivePlan/NoActivePlan.jsx';
import NotFound from '../NotFound/NotFound.jsx';

// App Component
function App() {
    return <BrowserRouter>
        <AuthProvider>
            <PropertyCardGridProvider>
                <CustomRouter/>
            </PropertyCardGridProvider>
        </AuthProvider>
     </BrowserRouter>;
}

export default App

function CustomRouter() {
    let location=useLocation();
    const { t } = useTranslation();

    //the document is the scroller, so it keeps its position across routes: start each new page at the top
    useEffect(()=>{
        window.scrollTo(0,0);
    },[location.pathname]);

    return(
        <div className='grid'>
            {(location.pathname === "/" || location.pathname === "/about" || location.pathname === "/pricing" || location.pathname === "/pricing"|| location.pathname === "/auth" || location.pathname === "/auth/login" || location.pathname === "/auth/register" || location.pathname === "/approval-pending" || location.pathname === "/registration-declined" || location.pathname === "/no-active-plan") &&
                <NavBarLandingPage/>}
            <Routes>
                <Route path="/" element={<B2BMain/>}/>
                <Route path="/pricing" element={<Pricing/>}/>
                <Route path="/about" element={<About/>}/>
                <Route path="/auth">
                    <Route index element={<AuthPortal/>}/>
                    <Route path="login" element={<UserLogin redirectionURL='/home'/>}/>
                    <Route path="register" element={<UserRegister/>}/>
                </Route>
                
                <Route path="/unauthorized" element={<UnauthorizedArea/>}/>
                <Route element={<NoActivePlan />}>
                        <Route path="/no-active-plan" element={<NoActivePlanPage/>}/>
                </Route>
                <Route element={<ApprovalPending />}>
                        <Route path="/approval-pending" element={<ApprovalPendingPage/>}/>
                </Route>
                <Route element={<Restricted />}>
                        <Route path="/restricted" element={<div>{t('placeholders.restricted')}</div>}/>
                </Route>
                <Route element={<RegistrationRequestDeclined />}>
                        <Route path="/registration-declined" element={<RegistrationDeclinedPage/>}/>
                </Route>

                <Route element={<PrivateRoute />}>
                    <Route path="/home" element={<Home />} />
                    <Route path="/search" element={<Search />} />
                    <Route path="/my-properties" element={<Properties/>}>
                        <Route index element={<MyProperties/>}/>
                        <Route path="associates-properties" element={<AssociatesProperties/>}/>
                        <Route path="favourites" element={<FavouriteProperties/>}/>
                        <Route path="property-alert" element={<div>{t('placeholders.propertyAlert')}</div>}/>
                    </Route>
                    
                    <Route path="/my-profile/:user" element={<MyProfile />}>
                        <Route index element={<MyProfilePage/>}/>
                        <Route path="dashboard" element={<div>{t('placeholders.dashboard')}</div>}/>
                        <Route path="associates" element={<Associates/>}/>
                        <Route path="subscription" element={<MyAccessZone/>}/>
                        
                    </Route> 
                    <Route path="/profile/:user" element={<UserProfile />}>
                        <Route index element={<ProfilePage/>}/>
                    </Route> 
                </Route>
                <Route element={<AdminRoute />}>
                    <Route path="/admin" element={<AdminLayout />}>
                        <Route path="home" element={<AdminDashboard />} />
                        <Route path="registration-requests" element={<RegistrationRequests />} />
                        <Route path="users" element={<AdminUsers />} />
                    </Route>
                </Route>
                <Route path="*" element={<NotFound />} />
            </Routes>
            {/* landing page and home only: the data-source credits are on /about and next to the data;
                the home hero's place picker suggests OpenStreetMap neighbourhoods, so its footer carries that credit */}
            {(location.pathname === "/" || location.pathname === "/home") && <SiteFooter osmCredit={location.pathname === "/home"}/>}
        </div>
    )
}