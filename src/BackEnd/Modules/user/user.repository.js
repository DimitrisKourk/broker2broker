
const USER_PUBLIC_COLUMNS = '`user_id`,`name`,`surname`,`business_name`,`AFM`,`area_of_operation`,`email`,`phone_landline`,`phone_mobile`,`role`,`username`,`profile_image`';

const getAllUsers= async (database)=>{
    const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM \`users\``;
    const [rows] = await database.query(sql);

    return rows;

}

const getUserByID= async (database,id)=>{
    const sql = 'SELECT * FROM `users` where `user_id`= ?';
    let values=[parseInt(id)];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {fountUser:false,message:"No users found matching the given id"};
    }
    return rows;

}

const getProfilePicture= async (database,userId)=>{
    const sql = 'SELECT profile_image FROM `users` where `user_id`= ?';
    let values=[userId];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {success:false,message:"Error getting profile picture"};
    }
    return {success:true,profileImage:rows[0].profile_image};

}

const createUser= async (database,userData)=>{
    const connection= await database.getConnection();
    try{
        let RegisterUserSuccess=false;
        let CreateRequestSuccess=false;

        const role= 0 // role_id of roles table referencing AprovalPendingUser
        const valuesUser= [userData.name,userData.surname,userData.business_name,userData.AFM,userData.area_of_operation,userData.email,userData.phone_mobile,userData.phone_landline,role,userData.username,userData.password];
        const sqlUser = 'INSERT INTO `users`(`name`,`surname`,`business_name`,`AFM`,`area_of_operation`,`email`,`phone_mobile`,`phone_landline`,`role`,`username`,`password`) VALUES (?,?,?,?,?,?,?,?,?,?,?)';

        const [result] = await connection.execute(sqlUser,valuesUser);

        //if the user inserted successfully, create the request
        if(result.affectedRows){
            RegisterUserSuccess=true;

            const id=result.insertId;
            const valuesRequest= [id];
            const sqlRequest = 'INSERT INTO `registrationrequests`(`request_date`,`status`,`user_id`) VALUES (NOW(),0,?)';

            const [result3] = await connection.execute(sqlRequest,valuesRequest);

            if(result3.affectedRows){
                CreateRequestSuccess=true;
            }
        }

        return {registerUserSuccess:RegisterUserSuccess,createRequestSuccess:CreateRequestSuccess};
    }
    finally{
        connection.release();
    }
}



const checkUsernameExists= async (database,username)=>{
    const sql = 'SELECT user_id FROM `users` where `username`= ?';
    let values=[username];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {usernameExists:false,message:"username available"};
    }
    return {usernameExists:true,message:"username unavailable"};

}
const getUserByUsername= async (database,username)=>{
    const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM \`users\` where \`username\`= ?`;
    let values=[username];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {success:false,message:"No user found matching this username"};
    }
    return {success:true,user:rows[0]};

}

//keeps the password hash, unlike getUserByUsername above - only for internal use by the login strategy, never returned to a client
const getUserCredentials= async (database,username)=>{
    const sql = 'SELECT * FROM `users` where `username`= ?';
    let values=[username];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {success:false,message:"No user found matching this username"};
    }
    return {success:true,user:rows[0]};

}


const getUserPassport= async (database,id)=>{
    const sql = 'SELECT user_id as id,username,name,role FROM `users` where `user_id`= ?';
    let values=[parseInt(id)];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {message:"No users found matching the given id"};
    }
    return rows;

}



const checkSubscription= async (database,id)=>{
    const sql = 'SELECT * FROM `subscriptions` where `user_id`= ?';
    let values=[parseInt(id)];
    const [rows] = await database.execute(sql,values);
    if(rows.length===0){
        return {plan:"none"};
    }
    return {plan:rows[0].sub_plan,end:rows[0].sub_end};

}

//joins the requesting user (registration info, never username/password) and the deciding admin's name
//LEFT JOIN on the approver because pending requests have none yet
const getRegistrationRequestsByStatus= async (database,status)=>{
    const sql = `SELECT r.request_id, r.request_date, r.status, r.decision_date, r.decline_reason,
                        u.user_id, u.name, u.surname, u.business_name, u.AFM, u.area_of_operation,
                        u.email, u.phone_mobile, u.phone_landline,
                        a.name AS approver_name, a.surname AS approver_surname
                 FROM \`registrationrequests\` r
                 JOIN \`users\` u ON u.user_id = r.user_id
                 LEFT JOIN \`users\` a ON a.user_id = r.approver_id
                 WHERE r.status = ?
                 ORDER BY r.request_date DESC`;
    const [rows] = await database.execute(sql,[status]);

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
                 FROM \`registrationrequests\`
                 WHERE user_id = ?
                 ORDER BY request_date DESC
                 LIMIT 1`;
    const [rows] = await database.execute(sql,[parseInt(userId)]);

    return rows[0] ?? null;

}

//moves a request to newStatus and sets the requesting user's role in one transaction
//only applies if the request is currently in one of fromStatuses - returns {updated:false} otherwise
//declineReason is only written when given, so reversing a decline keeps the old reason as history
const applyRegistrationDecision= async (database,{requestId,fromStatuses,newStatus,approverId,declineReason,role})=>{
    const connection= await database.getConnection();
    try{
        await connection.beginTransaction();

        const statusPlaceholders= fromStatuses.map(()=>'?').join(',');
        const reasonSql= declineReason===undefined ? '' : ', decline_reason=?';
        const requestValues= [newStatus,approverId,...(declineReason===undefined ? [] : [declineReason]),requestId,...fromStatuses];
        const requestSql= `UPDATE registrationrequests SET status=?, approver_id=?, decision_date=NOW()${reasonSql}
                           WHERE request_id=? AND status IN (${statusPlaceholders})`;
        const [requestResult]= await connection.execute(requestSql,requestValues);
        if(!requestResult.affectedRows){
            await connection.rollback();
            return {updated:false};
        }

        //user_id comes from the request row itself, never from the client
        const roleSql= 'UPDATE users u JOIN registrationrequests r ON r.user_id = u.user_id SET u.role=? WHERE r.request_id=?';
        await connection.execute(roleSql,[role,requestId]);

        await connection.commit();
        return {updated:true};
    }
    catch(e){
        await connection.rollback();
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
    const sql = `SELECT ${USER_PUBLIC_COLUMNS} FROM users where business_name LIKE ?`;
    const [rows] = await database.query(sql,values);
    if(rows.length===0){
        return {success:false,message:"No users found matching the given business name"};
    }
    return {success:true,users:rows};

}

const createAssociationRequest= async (database,requestorId,requesteeId)=>{

    const values= [requestorId,requesteeId];
    const sql = 'INSERT INTO `associationrequests`(`requestor_id`,`requestee_id`,`date_sent`) VALUES (?,?,NOW())';

    const [result] = await database.query(sql,values);

    if(result.affectedRows===0){
        return {success:false,message:"Failed to Send association request..."};
    }
        
    return {success:true,message:"Association request sent successfuly..."};
        

}

const cancelAssociationRequest= async (database,userId,requestId)=>{

    const values=[userId,requestId];
    const sql = 'update associationrequests set request_status=-1, date_answered=NOW() where requestor_id=? AND id=?';
    const [result] = await database.query(sql,values);
    if(result.affectedRows===0){
        return {message:"Error during approve request",success:false};        
    }
        
    return {message:"Request canceled successfully",success:true}; 

}

const acceptAssociationRequest= async (database,userId,requestId)=>{

    const values=[userId,requestId];
    const sql = 'update associationrequests set request_status=1, date_answered=NOW() where requestee_id=? AND id=?';
    const [result] = await database.query(sql,values);
        
    if(result.affectedRows===0){
        return {message:"Error during approve request",success:false};        
    }
        
    return {message:"Request approved successfully",success:true}; 

}

const declineAssociationRequest= async (database,userId,requestId)=>{

    const values=[userId,requestId];
    const sql = 'update associationrequests set request_status=2, date_answered=NOW() where requestee_id=? AND id=?';
    const [result] = await database.query(sql,values);
        
    if(result.affectedRows===0){
        return {message:"Error during decline request",success:false};

    }
    return {message:"Request declined successfully",success:true};

        
}

const getAssociationStatus= async (database,userId1,userId2)=>{
    // if users are associated returns true else returns false
    const values=[userId1,userId2]
    const sql = 'SELECT EXISTS (SELECT * FROM associates WHERE user_id=? and friend_id=? LIMIT 1) as `association_exists`';
    const [rows] = await database.query(sql,values);
         
    if(rows[0].association_exists){
     return {associates:true};
    }

    return {associates:false};

}

const getAssociationRequest= async (database,userId1,userId2)=>{
    // get request if not declined
    const values=[userId1,userId2,userId2,userId1]
    const sql = 'SELECT * FROM `associationrequests` where ((requestor_id=? AND requestee_id=?) OR (requestor_id=? AND requestee_id=?)) AND request_status=0';
    const [rows] = await database.query(sql,values);
         
    if(rows.length===0){
     return {found:false};
    }    
    return {found:true,data:rows[0]};

}

const createAssociation= async (database,requesteeId,requestorId)=>{

    const values= [requestorId,requesteeId,requesteeId,requestorId];
    const sql = 'INSERT INTO `associates`(`user_id`,`friend_id`,`association_date`) VALUES (?,?,NOW()),(?,?,NOW())';

    const [result] = await database.query(sql,values);
    console.log(result);
    if(result.affectedRows===0){
        return {success:false,message:"Failed to create association..."};
    }
        
    return {success:true,message:"Association created successfuly..."};
        

}

const deleteAssociation= async (database,userA,userB)=>{

    const values= [userA,userB,userB,userA];
    const sql = 'DELETE FROM `associates`WHERE ((user_id=? AND friend_id=?)OR(user_id=? AND friend_id=?))';

    const [result] = await database.query(sql,values);
    if(result.affectedRows===0){
        return {success:false,message:"Failed to delete association..."};
    }
        
    return {success:true,message:"Association deleted successfuly..."};
        

}


const getAssociates= async (database,userId)=>{
    try {
        const sql = 'SELECT friend_id AS user_id,name,surname,business_name,username,area_of_operation,profile_image FROM associates JOIN users ON associates.friend_id=users.user_id WHERE associates.user_id= ?';
        let values=[userId];
        console.log(userId)
        const [rows] = await database.execute(sql,values);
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
        
        let sql=  'UPDATE `users` SET profile_image=? WHERE user_id=?';
        
        const [result]=await database.execute(sql,values);
        if(result.affectedRows){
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
        
        let sql=  'UPDATE `users` SET role=? WHERE user_id=?';
        
        const [result]=await database.execute(sql,values);
        if(result.affectedRows){
            return {success:true,message:"User Role Updated successfully"};
        }
        return {success:false,message:"Error when updating user role"};

    }
    catch(e){
        console.log(e);
        throw e;
    }
}

export {getProfilePicture,getUserByBusinessName,getUserByID,getAllUsers,createUser,getUserByUsername,getUserCredentials,getUserPassport,checkUsernameExists,checkSubscription,getPendingRegistrationRequests,getApprovedRegistrationRequests,getDeclinedRegistrationRequests,getOwnRegistrationRequest,applyRegistrationDecision,createAssociationRequest,acceptAssociationRequest,declineAssociationRequest,getAssociationStatus,getAssociationRequest,cancelAssociationRequest,createAssociation,deleteAssociation,getAssociates,uploadProfilePicture,updateUserRole};