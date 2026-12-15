import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext";
import { useTranslation } from "react-i18next"
import { valueLabel } from "../../utils/valueLabels";
import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import "./PropertyDetailsTable.css"
import { floorLabel } from "../../utils/floors";
import { parsePrice } from "../../utils/price";
import { hasBedrooms, hasBathrooms, hasElevator, isLand } from "../../utils/propertyTypes";

const formatEuros=(amount)=>`${amount.toLocaleString('el-GR')} €`;

function PropertyDetailsTable({parent}) {
    const { t } = useTranslation();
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
    //only the rows the type has (utils/propertyTypes.js); land has none of the building ones
    const type=context.property.property_type;
    const building=!isLand(type);
  return (
        <div className="table-wrapper">
            <table className="spec-table">
                <caption>{t('property.detailsCaption')}</caption>
                <tbody>
                    <tr className="spec-category">
                        <td colSpan="2"></td>
                    </tr>
                    <tr>
                        <td className="spec-feature">{t('property.fields.price')}</td>
                        <td className="spec-value">{price!==null ? formatEuros(price) : t('common.notDefined')}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">{t('property.fields.pricePerSqm')}</td>
                        <td className="spec-value">{pricePerSqm}</td>
                    </tr>
                    {building && <>
                    <tr>
                        <td className="spec-feature">{t('property.fields.property_state')}</td>
                        <td className="spec-value">{valueLabel('propertyState',context.property.property_state)||t('common.notDefined')}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">{t('property.fields.construction_date')}</td>
                        <td className="spec-value">{context.property.construction_date||t('common.notDefined')}</td>
                    </tr>
                    </>}
                    <tr>
                        <td className="spec-feature">{t('property.fields.square_meters')}</td>
                        <td className="spec-value">{context.property.square_meters||0} m&#178;</td>
                    </tr>
                    {building &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.floor')}</td>
                        <td className="spec-value">{floorLabel(context.property.floor)}</td>
                    </tr>}
                    {hasElevator(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.elevator')}</td>
                        <td className="spec-value">{context.property.elevator?t('common.yes'):t('common.no')}</td>
                    </tr>}
                    {hasBedrooms(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.beds')}</td>
                        <td className="spec-value">{context.property.beds||0}</td>
                    </tr>}
                    {hasBathrooms(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.baths')}</td>
                        <td className="spec-value">{context.property.baths||0}</td>
                    </tr>}
                    {building && <>
                    <tr>
                        <td className="spec-feature">{t('property.fields.balcony')}</td>
                        <td className="spec-value">{context.property.balcony?t('common.yes'):t('common.no')}</td>
                    </tr>
                    {context.property.balcony?
                        <tr>
                            <td className="spec-feature">{t('property.fields.balcony_square_meters')}</td>
                            <td className="spec-value">{context.property.balcony_square_meters||0} m&#178;</td>
                        </tr>
                        :null
                    }
                    <tr>
                        <td className="spec-feature">{t('property.fields.parking_space')}</td>
                        <td className="spec-value">{context.property.parking_space||0}</td>
                    </tr>
                    {context.property?.property_orientation?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_orientation')}</td>
                            <td className="spec-value">{valueLabel('orientation',context.property.property_orientation)||t('common.notDefined')}</td>
                        </tr>
                        :null
                    }
                    
                    {context.property?.heating_type ?
                        <tr>
                            <td className="spec-feature">{t('property.fields.heating_type')}</td>
                            <td className="spec-value">{valueLabel('heatingType',context.property.heating_type)}</td>
                        </tr>
                        :null
                    }
                    {/* a means can be picked without a type (Step 5), so it shows whenever it's set */}
                    {context.property?.heating_means && context.property.heating_type!=="No Heating"?
                        <tr>
                            <td className="spec-feature">{t('property.fields.heating_means')}</td>
                            <td className="spec-value">{valueLabel('heatingMeans',context.property.heating_means)||t('common.notDefined')}</td>
                        </tr>
                        :null
                    }
                    <tr>
                        <td className="spec-feature">{t('property.fields.energy_class')}</td>
                        <td className="spec-value">{context.property.energy_class||t('common.notDefined')}</td>
                    </tr>
                    </>}
                    {("property_owner_name" in context.property )&& context.property.property_owner_name!==""?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_owner_name')}</td>
                            <td className="spec-value">{context.property.property_owner_name}</td>
                        </tr>
                        :null
                    }
                    {("property_owner_phone" in context.property) && context.property.property_owner_phone!==""?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_owner_phone')}</td>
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
