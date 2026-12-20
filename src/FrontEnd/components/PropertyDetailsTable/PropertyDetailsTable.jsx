import { UsePropertyDetails } from "../PropertyDetailsContext/PropertyDetailsContext";
import { useTranslation } from "react-i18next"
import { valueLabel } from "../../utils/valueLabels";
import { UsePropertyStepForm } from "../PropertyStepFormContext/PropertyStepFormContext";
import "./PropertyDetailsTable.css"
import { floorLabel } from "../../utils/floors";
import { parsePrice } from "../../utils/price";
import { hasBedrooms, hasBathrooms, hasElevator, isLand } from "../../utils/propertyTypes";
import { formatArea, pricePerArea, usesStremmata } from "../../utils/area";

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
    //only the rows the type has (utils/propertyTypes.js); land has none of the building ones
    const type=context.property.property_type;
    //land's area and price go by the stremma, everything else's by the m² (utils/area.js)
    const squareMeters=Number(context.property?.square_meters);
    const perArea=pricePerArea(price,squareMeters,type);
    const pricePerSqm=perArea!==null ? formatEuros(perArea) : '—';
    const stremmata=usesStremmata(type);
    const building=!isLand(type);
    //the step form's overview shows every row the type has, with "not defined" for what was skipped, so the broker
    //can check the whole listing; the details page leaves the optional empty ones out.
    //A new property starts as {}, so a skipped field is still unset there, unlike a real 0 (ground floor, no rooms)
    const review=parent==="stepForm";
    const isUnset=(value)=>value===undefined || value===null || value==="";
    const notDefined=t('common.notDefined');
    const count=(value)=>review && isUnset(value) ? notDefined : value||0;
    const perMonth=context.property.rental ? t('property.perMonth') : "";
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
                        <td className="spec-value">{price!==null ? `${formatEuros(price)}${perMonth}` : notDefined}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">{t(stremmata ? 'property.fields.pricePerStremma' : 'property.fields.pricePerSqm')}</td>
                        <td className="spec-value">{pricePerSqm}{pricePerSqm!=='—' && perMonth}</td>
                    </tr>
                    {building && <>
                    <tr>
                        <td className="spec-feature">{t('property.fields.property_state')}</td>
                        <td className="spec-value">{valueLabel('propertyState',context.property.property_state)||notDefined}</td>
                    </tr>
                    <tr>
                        <td className="spec-feature">{t('property.fields.construction_date')}</td>
                        <td className="spec-value">{context.property.construction_date||notDefined}</td>
                    </tr>
                    </>}
                    <tr>
                        <td className="spec-feature">{t(stremmata ? 'property.fields.area' : 'property.fields.square_meters')}</td>
                        <td className="spec-value">{review && !(squareMeters>0) ? notDefined : formatArea(squareMeters||0,type,t)}</td>
                    </tr>
                    {building &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.floor')}</td>
                        <td className="spec-value">{review && isUnset(context.property.floor) ? notDefined : floorLabel(context.property.floor)}</td>
                    </tr>}
                    {hasElevator(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.elevator')}</td>
                        <td className="spec-value">{context.property.elevator?t('common.yes'):t('common.no')}</td>
                    </tr>}
                    {hasBedrooms(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.beds')}</td>
                        <td className="spec-value">{count(context.property.beds)}</td>
                    </tr>}
                    {hasBathrooms(type) &&
                    <tr>
                        <td className="spec-feature">{t('property.fields.baths')}</td>
                        <td className="spec-value">{count(context.property.baths)}</td>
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
                        <td className="spec-value">{count(context.property.parking_space)}</td>
                    </tr>
                    {context.property?.property_orientation || review?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_orientation')}</td>
                            <td className="spec-value">{valueLabel('orientation',context.property.property_orientation)||notDefined}</td>
                        </tr>
                        :null
                    }
                    
                    {context.property?.heating_type || review ?
                        <tr>
                            <td className="spec-feature">{t('property.fields.heating_type')}</td>
                            <td className="spec-value">{valueLabel('heatingType',context.property.heating_type)||notDefined}</td>
                        </tr>
                        :null
                    }
                    {/* a means can be picked without a type (Step 5), so it shows whenever it's set */}
                    {(context.property?.heating_means || review) && context.property.heating_type!=="No Heating"?
                        <tr>
                            <td className="spec-feature">{t('property.fields.heating_means')}</td>
                            <td className="spec-value">{valueLabel('heatingMeans',context.property.heating_means)||notDefined}</td>
                        </tr>
                        :null
                    }
                    <tr>
                        <td className="spec-feature">{t('property.fields.energy_class')}</td>
                        <td className="spec-value">{context.property.energy_class||notDefined}</td>
                    </tr>
                    </>}
                    {context.property.property_owner_name?.trim() || review ?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_owner_name')}</td>
                            <td className="spec-value">{context.property.property_owner_name?.trim() || notDefined}</td>
                        </tr>
                        :null
                    }
                    {context.property.property_owner_phone?.trim() || review ?
                        <tr>
                            <td className="spec-feature">{t('property.fields.property_owner_phone')}</td>
                            <td className="spec-value">{context.property.property_owner_phone?.trim() || notDefined}</td>
                        </tr>
                        :null
                    }
                    
                </tbody>
            </table>
        </div>
  )
}

export default PropertyDetailsTable
