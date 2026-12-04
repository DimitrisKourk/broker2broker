
const USER_PUBLIC_COLUMNS = 'user_id,name,surname,business_name,afm,area_of_operation,email,phone_landline,phone_mobile,role,username,profile_image';

//every user for the admin users page, any status: role with its roles-table name, the primary unit and region,
//the registration request (status and proposed office's unit, both null without one)
const getAllUsers= async (database)=>{
    const sql = `SELECT u.user_id, u.username, u.name, u.surname, u.business_name, u.afm, u.email,
                        u.phone_mobile, u.phone_landline, u.area_of_operation,
                        u.role, ro.role_name,
                        u.home_location_id, home.short_name AS home_unit_name,
                        home.region_id AS home_region_id, region.short_name AS home_region_name,
                        u.home_location_set_at,
                        req.status AS request_status, proposed.regional_unit_id AS proposed_unit_id
                 FROM users u
                 LEFT JOIN roles ro ON ro.role_id = u.role
                 LEFT JOIN locations home ON home.location_id = u.home_location_id
                 LEFT JOIN locations region ON region.location_id = home.region_id
                 LEFT JOIN registrationrequests req ON req.user_id = u.user_id
                 LEFT JOIN locations proposed ON proposed.location_id = req.proposed_location_id
                 ORDER BY lower(u.username)`;
    const {rows} = await database.query(sql);
    return rows;
}

const getUserByID= async (database,id)=>{
    const sql = 'SELECT * FROM users where user_id= $1';
    let values=[parseInt(id)];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {fountUser:false,message:"No users found matching the given id"};
    }
    return rows;

}

const getProfilePicture= async (database,userId)=>{
    const sql = 'SELECT profile_image FROM users where user_id= $1';
    let values=[userId];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"Error getting profile picture"};
    }
    return {success:true,profileImage:rows[0].profile_image};

}

//user + their registration request are inserted in one transaction, so a user can never exist without a request
const createUser= async (database,userData)=>{
    const connection= await database.connect();
    try{
        let RegisterUserSuccess=false;
        let CreateRequestSuccess=false;

        await connection.query('BEGIN');

        const role= 0 // role_id of roles table referencing AprovalPendingUser
        const valuesUser= [userData.name,userData.surname,userData.business_name,userData.afm,userData.area_of_operation,userData.email,userData.phone_mobile,userData.phone_landline,role,userData.username,userData.password];
        const sqlUser = 'INSERT INTO users(name,surname,business_name,afm,area_of_operation,email,phone_mobile,phone_landline,role,username,password) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING user_id';

        const result = await connection.query(sqlUser,valuesUser);

        //if the user inserted successfully, create the request
        if(result.rowCount){
            RegisterUserSuccess=true;

            const id=result.rows[0].user_id;
            const valuesRequest= [id,userData.proposed_location_id];
            const sqlRequest = 'INSERT INTO registrationrequests(request_date,status,user_id,proposed_location_id) VALUES (NOW(),0,$1,$2)';

            const result3 = await connection.query(sqlRequest,valuesRequest);

            if(result3.rowCount){
                CreateRequestSuccess=true;
            }
        }

        await connection.query('COMMIT');
        return {registerUserSuccess:RegisterUserSuccess,createRequestSuccess:CreateRequestSuccess};
    }
    catch(e){
        await connection.query('ROLLBACK');
        throw e;
    }
    finally{
        connection.release();
    }
}



//usernames are matched case-insensitively (users_username_lower_idx) but stored and shown as typed
const checkUsernameExists= async (database,username)=>{
    const sql = 'SELECT user_id FROM users where lower(username)= lower($1)';
    let values=[username];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {usernameExists:false,message:"username available"};
    }
    return {usernameExists:true,message:"username unavailable"};

}
const getUserByUsername= async (database,username)=>{
    const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM users where lower(username)= lower($1)`;
    let values=[username];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"No user found matching this username"};
    }
    return {success:true,user:rows[0]};

}

//keeps the password hash, unlike getUserByUsername above - only for internal use by the login strategy, never returned to a client
const getUserCredentials= async (database,username)=>{
    const sql = 'SELECT * FROM users where lower(username)= lower($1)';
    let values=[username];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"No user found matching this username"};
    }
    return {success:true,user:rows[0]};

}


const getUserPassport= async (database,id)=>{
    const sql = 'SELECT user_id as id,username,name,role FROM users where user_id= $1';
    let values=[parseInt(id)];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {message:"No users found matching the given id"};
    }
    return rows;

}



const checkSubscription= async (database,id)=>{
    const sql = 'SELECT * FROM subscriptions where user_id= $1';
    let values=[parseInt(id)];
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {plan:"none"};
    }
    return {plan:rows[0].sub_plan,end:rows[0].sub_end};

}

//the settlement the broker proposed at registration, with what buildLabel needs (null if it isn't a settlement)
const getSettlementForLabel= async (database,locationId)=>{
    const sql = `SELECT l.location_id, l.short_name, l.community, l.qualifier, l.regional_unit_id,
                        m.short_name AS municipality_name,
                        EXISTS (SELECT 1 FROM locations d
                                WHERE d.parent_id = l.parent_id AND d.short_name = l.short_name
                                  AND d.location_id <> l.location_id) AS ambiguous
                 FROM locations l
                 JOIN locations m ON m.location_id = l.municipality_id
                 WHERE l.location_id = $1 AND l.level = 'settlement'`;
    const {rows} = await database.query(sql,[locationId]);
    return rows[0] ?? null;
}

//joins the requesting user (registration info, never username/password) and the deciding admin's name,
//plus the proposed office's regional unit (to preset the approval dropdown) and the verified primary unit's id.
//LEFT JOINs because pending requests have no approver, and requests from before the location pick no proposal
const getRegistrationRequestsByStatus= async (database,status)=>{
    const sql = `SELECT r.request_id, r.request_date, r.status, r.decision_date, r.decline_reason, r.proposed_location_id,
                        p.regional_unit_id AS proposed_unit_id, pru.short_name AS proposed_unit_name,
                        u.user_id, u.name, u.surname, u.business_name, u.afm, u.area_of_operation,
                        u.email, u.phone_mobile, u.phone_landline,
                        u.home_location_id,
                        a.name AS approver_name, a.surname AS approver_surname
                 FROM registrationrequests r
                 JOIN users u ON u.user_id = r.user_id
                 LEFT JOIN users a ON a.user_id = r.approver_id
                 LEFT JOIN locations p ON p.location_id = r.proposed_location_id
                 LEFT JOIN locations pru ON pru.location_id = p.regional_unit_id
                 WHERE r.status = $1
                 ORDER BY r.request_date DESC`;
    const {rows} = await database.query(sql,[status]);

    return rows;

}
const getPendingRegistrationRequests= async (database)=>{
    return await getRegistrationRequestsByStatus(database,0);
}
const getApprovedRegistrationRequests= async (database)=>{
    return await getRegistrationRequestsByStatus(database,1);
}
const getDeclinedRegistrationRequests= async (database)=>{
    return await getRegistrationRequestsByStatus(database,2);
}

//the logged-in user's own (latest) request - only the fields they're allowed to see, no approver info
const getOwnRegistrationRequest= async (database,userId)=>{
    const sql = `SELECT status, request_date, decision_date, decline_reason
                 FROM registrationrequests
                 WHERE user_id = $1
                 ORDER BY request_date DESC
                 LIMIT 1`;
    const {rows} = await database.query(sql,[parseInt(userId)]);

    return rows[0] ?? null;

}

//a regional unit by id, or null if the id isn't one
const getRegionalUnit= async (database,locationId)=>{
    const sql = `SELECT location_id, short_name FROM locations WHERE location_id = $1 AND level = 'regional_unit'`;
    const {rows} = await database.query(sql,[locationId]);
    return rows[0] ?? null;
}

//the settlement a request proposed as the registered office; null without a proposal or for an unknown request
const getRequestProposedLocation= async (database,requestId)=>{
    const sql = 'SELECT proposed_location_id FROM registrationrequests WHERE request_id = $1';
    const {rows} = await database.query(sql,[requestId]);
    return rows[0]?.proposed_location_id ?? null;
}

//a user's registration request status and proposed office (both null without a request), or null for an unknown user
const getUserRegistration= async (database,userId)=>{
    const sql = `SELECT u.user_id, r.status AS request_status, r.proposed_location_id
                 FROM users u LEFT JOIN registrationrequests r ON r.user_id = u.user_id
                 WHERE u.user_id = $1`;
    const {rows} = await database.query(sql,[userId]);
    return rows[0] ?? null;
}

//an admin's change of the verified primary regional unit, with its label; a no-op (rowCount 0) when the unit
//is already the user's, so choosing the same unit doesn't overwrite the label or who set it
const setHomeLocation= async (database,userId,{id,areaLabel},adminId)=>{
    const sql = `UPDATE users SET home_location_id=$2, home_location_set_by=$3, home_location_set_at=NOW(), area_of_operation=$4
                 WHERE user_id=$1 AND home_location_id IS DISTINCT FROM $2`;
    const result = await database.query(sql,[userId,id,adminId,areaLabel]);
    return {updated: result.rowCount>0};
}

//moves a request to newStatus and sets the requesting user's role in one transaction
//only applies if the request is currently in one of fromStatuses - returns {updated:false} otherwise
//declineReason is only written when given, so reversing a decline keeps the old reason as history
//homeLocation ({id, areaLabel}) sets the verified primary regional unit and its label in the same transaction,
//recorded as set by the approver
const applyRegistrationDecision= async (database,{requestId,fromStatuses,newStatus,approverId,declineReason,role,homeLocation})=>{
    const connection= await database.connect();
    try{
        await connection.query('BEGIN');

        //decline_reason is optional, so it shifts the $n of the params after it
        const reasonSql= declineReason===undefined ? '' : ', decline_reason=$3';
        const requestValues= [newStatus,approverId,...(declineReason===undefined ? [] : [declineReason]),requestId,fromStatuses];
        const requestIdParam= requestValues.length-1;
        const requestSql= `UPDATE registrationrequests SET status=$1, approver_id=$2, decision_date=NOW()${reasonSql}
                           WHERE request_id=$${requestIdParam} AND status = ANY($${requestIdParam+1})`;
        const requestResult= await connection.query(requestSql,requestValues);
        if(!requestResult.rowCount){
            await connection.query('ROLLBACK');
            return {updated:false};
        }

        //user_id comes from the request row itself, never from the client
        if(homeLocation){
            const userSql= `UPDATE users u SET role=$1, home_location_id=$3, home_location_set_by=$4, home_location_set_at=NOW(),
                                   area_of_operation=$5
                            FROM registrationrequests r WHERE r.user_id = u.user_id AND r.request_id=$2`;
            await connection.query(userSql,[role,requestId,homeLocation.id,approverId,homeLocation.areaLabel]);
        }
        else{
            const roleSql= 'UPDATE users u SET role=$1 FROM registrationrequests r WHERE r.user_id = u.user_id AND r.request_id=$2';
            await connection.query(roleSql,[role,requestId]);
        }

        await connection.query('COMMIT');
        return {updated:true};
    }
    catch(e){
        await connection.query('ROLLBACK');
        throw e;
    }
    finally{
        connection.release();
    }
}

const getUserByBusinessName= async (database,businessName)=>{
    const name="%"+businessName+"%"
    const values=[name]
    console.log(values)
    //case/accent-insensitive on both sides; matches the users_business_name_trgm_idx expression index
    const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM users where normalize_text(business_name) LIKE normalize_text($1)`;
    const {rows} = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"No users found matching the given business name"};
    }
    return {success:true,users:rows};

}

const createAssociationRequest= async (database,requestorId,requesteeId)=>{

    const values= [requestorId,requesteeId];
    const sql = 'INSERT INTO associationrequests(requestor_id,requestee_id,date_sent) VALUES ($1,$2,NOW())';

    const result = await database.query(sql,values);

    if(result.rowCount===0){
        return {success:false,message:"Failed to Send association request..."};
    }
        
    return {success:true,message:"Association request sent successfully..."};
        

}

const cancelAssociationRequest= async (database,userId,requestId)=>{

    const values=[userId,requestId];
    //only a still-pending request can be cancelled
    const sql = 'update associationrequests set request_status=-1, date_answered=NOW() where requestor_id=$1 AND id=$2 AND request_status=0';
    const result = await database.query(sql,values);
    if(result.rowCount===0){
        return {message:"Could not cancel: request not found or no longer pending",success:false};        
    }
        
    return {message:"Request canceled successfully",success:true}; 

}

//marks a pending request as accepted and creates the association in one transaction
//the other user is the request's own requestor_id, never an id from the client
const acceptAssociationRequest= async (database,userId,requestId)=>{
    const connection= await database.connect();
    try{
        await connection.query('BEGIN');

        const values=[userId,requestId];
        const sql = 'update associationrequests set request_status=1, date_answered=NOW() where requestee_id=$1 AND id=$2 AND request_status=0 RETURNING requestor_id';
        const result = await connection.query(sql,values);

        if(result.rowCount===0){
            await connection.query('ROLLBACK');
            return {message:"Could not accept: request not found or no longer pending",success:false};
        }

        const association= await createAssociation(connection,userId,result.rows[0].requestor_id);

        await connection.query('COMMIT');
        return association;
    }
    catch(e){
        await connection.query('ROLLBACK');
        throw e;
    }
    finally{
        connection.release();
    }
}

const declineAssociationRequest= async (database,userId,requestId)=>{

    const values=[userId,requestId];
    //only a still-pending request can be declined
    const sql = 'update associationrequests set request_status=2, date_answered=NOW() where requestee_id=$1 AND id=$2 AND request_status=0';
    const result = await database.query(sql,values);
        
    if(result.rowCount===0){
        return {message:"Could not decline: request not found or no longer pending",success:false};

    }
    return {message:"Request declined successfully",success:true};

        
}

const getAssociationStatus= async (database,userId1,userId2)=>{
    // if users are associated returns true else returns false
    const values=[userId1,userId2]
    const sql = 'SELECT EXISTS (SELECT * FROM associates WHERE user_id=$1 and friend_id=$2) as association_exists';
    const {rows} = await database.query(sql,values);
         
    if(rows[0].association_exists){
     return {associates:true};
    }

    return {associates:false};

}

const getAssociationRequest= async (database,userId1,userId2)=>{
    // get request if not declined
    const values=[userId1,userId2,userId2,userId1]
    const sql = 'SELECT * FROM associationrequests where ((requestor_id=$1 AND requestee_id=$2) OR (requestor_id=$3 AND requestee_id=$4)) AND request_status=0';
    const {rows} = await database.query(sql,values);
         
    if(rows.length===0){
     return {found:false};
    }    
    return {found:true,data:rows[0]};

}

const createAssociation= async (database,requesteeId,requestorId)=>{

    const values= [requestorId,requesteeId,requesteeId,requestorId];
    //ON CONFLICT: if either direction already exists, keep it instead of failing on the unique (user_id,friend_id) key
    const sql = 'INSERT INTO associates(user_id,friend_id,association_date) VALUES ($1,$2,NOW()),($3,$4,NOW()) ON CONFLICT (user_id,friend_id) DO NOTHING';

    const result = await database.query(sql,values);
    console.log(result.rowCount);
        
    return {success:true,message:"Association created successfully..."};
        

}

const deleteAssociation= async (database,userA,userB)=>{

    const values= [userA,userB,userB,userA];
    const sql = 'DELETE FROM associates WHERE ((user_id=$1 AND friend_id=$2)OR(user_id=$3 AND friend_id=$4))';

    const result = await database.query(sql,values);
    if(result.rowCount===0){
        return {success:false,message:"Failed to delete association..."};
    }
        
    return {success:true,message:"Association deleted successfully..."};
        

}


const getAssociates= async (database,userId)=>{
    try {
        const sql = 'SELECT friend_id AS user_id,name,surname,business_name,username,area_of_operation,profile_image FROM associates JOIN users ON associates.friend_id=users.user_id WHERE associates.user_id= $1';
        let values=[userId];
        console.log(userId)
        const {rows} = await database.query(sql,values);
        if(rows.length===0){
            return {success:false,message:"No Associates Found"};
        }
        return {success:true,users:rows};

    } catch (err) {
        console.log(err)

        throw err;
    }
}

const uploadProfilePicture=async(database,profilePicture,userId)=>{

    try{
        let values=[profilePicture,userId];
        
        let sql=  'UPDATE users SET profile_image=$1 WHERE user_id=$2';
        
        const result=await database.query(sql,values);
        if(result.rowCount){
            return {success:true,message:"User Profile Picture uploaded successfully"};
        }

        return {success:false,message:"Error when uploading Profile Picture"};

    }
    catch(e){
        console.log(e);
        throw e;
    }
}

const updateUserRole=async(database,userId,role)=>{

    try{
        let values=[role,userId];
        
        let sql=  'UPDATE users SET role=$1 WHERE user_id=$2';
        
        const result=await database.query(sql,values);
        if(result.rowCount){
            return {success:true,message:"User Role Updated successfully"};
        }
        return {success:false,message:"Error when updating user role"};

    }
    catch(e){
        console.log(e);
        throw e;
    }
}

//the user's primary regional unit and the region it sits in; both null while no primary location is set
const getHomeLocation= async (database,userId)=>{
    const sql = `SELECT u.home_location_id, home.region_id AS home_region_id
                 FROM users u LEFT JOIN locations home ON home.location_id = u.home_location_id
                 WHERE u.user_id=$1`;
    const {rows} = await database.query(sql,[userId]);
    return rows[0] ?? {home_location_id:null, home_region_id:null};
}

//every regional unit in the home region plus in the user's unexpired unlocked regions (locationaccess)
const getRegionalUnitsInRegions= async (database,userId,homeRegionId)=>{
    const sql = `SELECT location_id FROM locations
                 WHERE level='regional_unit' AND (region_id=$2 OR region_id IN (
                     SELECT region_id FROM locationaccess
                     WHERE user_id=$1 AND (expires_at IS NULL OR expires_at > now())))
                 ORDER BY location_id`;
    const {rows} = await database.query(sql,[userId,homeRegionId]);
    return rows.map(row=>row.location_id);
}

//the names of a user's primary regional unit and its region, for their own plan display; nulls without one
const getHomeLocationNames= async (database,userId)=>{
    const sql = `SELECT home.location_id AS unit_id, home.short_name AS unit_name,
                        region.location_id AS region_id, region.short_name AS region_name
                 FROM users u
                 LEFT JOIN locations home ON home.location_id = u.home_location_id
                 LEFT JOIN locations region ON region.location_id = home.region_id
                 WHERE u.user_id = $1`;
    const {rows} = await database.query(sql,[userId]);
    return rows[0] ?? {unit_id:null, unit_name:null, region_id:null, region_name:null};
}

//a user's role and primary region, for granting add-on regions; null for an unknown user
const getUserForRegionAccess= async (database,userId)=>{
    const sql = `SELECT u.user_id, u.role, home.region_id AS home_region_id
                 FROM users u LEFT JOIN locations home ON home.location_id = u.home_location_id
                 WHERE u.user_id = $1`;
    const {rows} = await database.query(sql,[userId]);
    return rows[0] ?? null;
}

//a user's role and registration request status (null without a request), for an admin's role change; null for an unknown user
const getUserForRoleChange= async (database,userId)=>{
    const sql = `SELECT u.user_id, u.role, r.status AS request_status
                 FROM users u LEFT JOIN registrationrequests r ON r.user_id = u.user_id
                 WHERE u.user_id = $1`;
    const {rows} = await database.query(sql,[userId]);
    return rows[0] ?? null;
}

//an admin's change of a user's role (the plan); a no-op (updated false) when it's already that role
const setUserRole= async (database,userId,role)=>{
    const result = await database.query('UPDATE users SET role=$2 WHERE user_id=$1 AND role IS DISTINCT FROM $2',[userId,role]);
    return {updated: result.rowCount>0};
}

//an admin's edit of a user's contact and business details (already validated); found false for an unknown user
const updateUserDetails= async (database,userId,details)=>{
    const sql = `UPDATE users SET name=$2, surname=$3, business_name=$4, afm=$5, email=$6, phone_mobile=$7, phone_landline=$8
                 WHERE user_id=$1`;
    const result = await database.query(sql,[userId,details.name,details.surname,details.business_name,details.afm,
                                             details.email,details.phone_mobile,details.phone_landline]);
    return {found: result.rowCount>0};
}

const getRegion= async (database,locationId)=>{
    const sql = `SELECT location_id, short_name FROM locations WHERE location_id = $1 AND level = 'region'`;
    const {rows} = await database.query(sql,[locationId]);
    return rows[0] ?? null;
}

//every add-on region granted to the user, expired ones included (flagged), with the granting admin's username
const getRegionAccess= async (database,userId)=>{
    const sql = `SELECT la.region_id, r.short_name AS region_name, la.granted_at, la.expires_at,
                        la.granted_by, g.username AS granted_by_username,
                        (la.expires_at IS NOT NULL AND la.expires_at <= now()) AS expired
                 FROM locationaccess la
                 JOIN locations r ON r.location_id = la.region_id
                 LEFT JOIN users g ON g.user_id = la.granted_by
                 WHERE la.user_id = $1
                 ORDER BY normalize_text(r.short_name), r.short_name`;
    const {rows} = await database.query(sql,[userId]);
    return rows;
}

//grants an add-on region, or re-grants it (new expiry, granter and grant time) when the user already has it;
//expiresAt null = no expiry
const grantRegionAccess= async (database,userId,regionId,expiresAt,adminId)=>{
    const sql = `INSERT INTO locationaccess (user_id, region_id, granted_by, granted_at, expires_at)
                 VALUES ($1, $2, $3, now(), $4)
                 ON CONFLICT (user_id, region_id)
                 DO UPDATE SET granted_by = EXCLUDED.granted_by, granted_at = EXCLUDED.granted_at, expires_at = EXCLUDED.expires_at
                 RETURNING (xmax = 0) AS created`;
    const {rows} = await database.query(sql,[userId,regionId,adminId,expiresAt]);
    return {created: rows[0].created};
}

const revokeRegionAccess= async (database,userId,regionId)=>{
    const result = await database.query('DELETE FROM locationaccess WHERE user_id = $1 AND region_id = $2',[userId,regionId]);
    return {deleted: result.rowCount>0};
}

export {getHomeLocationNames,getUserForRoleChange,setUserRole,updateUserDetails,getUserForRegionAccess,getRegion,getRegionAccess,grantRegionAccess,revokeRegionAccess,getRegionalUnit,getRequestProposedLocation,getUserRegistration,setHomeLocation,getSettlementForLabel,getHomeLocation,getRegionalUnitsInRegions,getProfilePicture,getUserByBusinessName,getUserByID,getAllUsers,createUser,getUserByUsername,getUserCredentials,getUserPassport,checkUsernameExists,checkSubscription,getPendingRegistrationRequests,getApprovedRegistrationRequests,getDeclinedRegistrationRequests,getOwnRegistrationRequest,applyRegistrationDecision,createAssociationRequest,acceptAssociationRequest,declineAssociationRequest,getAssociationStatus,getAssociationRequest,cancelAssociationRequest,deleteAssociation,getAssociates,uploadProfilePicture,updateUserRole};