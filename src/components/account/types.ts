import type { LeadSubmission } from '../../types';
export interface Payment {id:string;order_id:string;method:string;status:string;amount_rial:string;reference?:string;review_note:string;has_receipt:boolean;created_at:string;phone?:string;full_name?:string;reviewed_by?:string}
export interface CustomerOrder extends LeadSubmission {fulfillment_status:string;tracking_number:string;payments:Payment[]}
