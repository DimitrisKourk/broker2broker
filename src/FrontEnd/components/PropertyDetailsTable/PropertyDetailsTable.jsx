import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext";
import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import "./PropertyDetailsTable.css"
import { floorLabel } from "../../utils/floors";
import { parsePrice } from "../../utils/price";
import { hasRooms } from "../../utils/propertyTypes";

const formatEuros=(amount)=>`${amount.toLocaleString('el-GR')} €`;

function PropertyDetailsTable({parent}) {
    let context;

    if(parent==="stepForm") {
        context=UsePropertyStepForm();
    }
    else {
        context=UsePropertyDetails();
    }
    
    //in the step form the price is still as typed ("150.000"); 0 or unset means no price
    const price=parsePrice(context.property?.price);
    const squareMeters=Number(context.property?.square_meters);
    const pricePerSqm=price!==null && squareMeters>0 ? formatEuros(Math.round(price/squareMeters)) : '—';
  return (
        <div className="table-wrapper">
            <table className="spec-table">
                <caption>Property Details</caption>
                <tbody>
                    <tr className="spec-category">
                        <td colSpan="2"></td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Price</td>
                        <td className="spec-value">{price!==null ? formatEuros(price) : 'Not Defined'}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Price per sqm</td>
                        <td className="spec-value">{pricePerSqm}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Property State</td>
                        <td className="spec-value">{context.property.property_state||'Not Defined'}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Construction Year</td>
                        <td className="spec-value">{context.property.construction_date||'Not Defined'}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Square Meters</td>
                        <td className="spec-value">{context.property.square_meters||0} m&#178;</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Floor</td>
                        <td className="spec-value">{floorLabel(context.property.floor)}</td>
                    </tr>
                    {/* parking has no elevator, and parking and storage no rooms (Step 4 hides them, the server stores 0) */}
                    {context.property.property_type!=="Parking" &&
                    <tr>
                        <td className="spec-feature">Elevator</td>
                        <td className="spec-value">{context.property.elevator?'Yes':'No'}</td>
                    </tr>}
                    {hasRooms(context.property.property_type) && <>
                    <tr>
                        <td className="spec-feature">Bedrooms</td>
                        <td className="spec-value">{context.property.beds||0}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">Bathrooms</td>
                        <td className="spec-value">{context.property.baths||0}</td>
                    </tr>
                    </>}
                    <tr>
                        <td className="spec-feature">Balcony</td>
                        <td className="spec-value">{context.property.balcony?'Yes':'No'}</td>
                    </tr>
                    {context.property.balcony?
                        <tr>
                            <td className="spec-feature">Balcony Square Meters</td>
                            <td className="spec-value">{context.property.balcony_square_meters||0} m&#178;</td>
                        </tr>
                        :null
                    }
                    <tr>
                        <td className="spec-feature">Parking Space</td>
                        <td className="spec-value">{context.property.parking_space||0}</td>
                    </tr>
                    {context.property?.property_orientation?
                        <tr>
                            <td className="spec-feature">Orientation</td>
                            <td className="spec-value">{context.property.property_orientation||'Not Defined'}</td>
                        </tr>
                        :null
                    }
                    
                    {context.property?.heating_type ?
                        <tr>
                            <td className="spec-feature">Heating Type</td>
                            <td className="spec-value">{context.property.heating_type}</td>
                        </tr>
                        :null
                    }
                    {/* a means can be picked without a type (Step 5), so it shows whenever it's set */}
                    {context.property?.heating_means && context.property.heating_type!=="No Heating"?
                        <tr>
                            <td className="spec-feature">Heating Means</td>
                            <td className="spec-value">{context.property.heating_means||'Not Defined'}</td>
                        </tr>
                        :null
                    }
                    <tr>
                        <td className="spec-feature">Energy Class</td>
                        <td className="spec-value">{context.property.energy_class||'Not Defined'}</td>
                    </tr>
                    {("property_owner_name" in context.property )&& context.property.property_owner_name!==""?
                        <tr>
                            <td className="spec-feature">Owner's Name</td>
                            <td className="spec-value">{context.property.property_owner_name}</td>
                        </tr>
                        :null
                    }
                    {("property_owner_phone" in context.property) && context.property.property_owner_phone!==""?
                        <tr>
                            <td className="spec-feature">Owner's Phone</td>
                            <td className="spec-value">{context.property.property_owner_phone}</td>
                        </tr>
                        :null
                    }
                    
                </tbody>
            </table>
        </div>
  )
}

export default PropertyDetailsTable
