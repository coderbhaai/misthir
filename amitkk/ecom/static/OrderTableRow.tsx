import { TableCell, TableRow } from '@amitkk/components/basic/table';
import CartSkuDetails from '@amitkk/ecom/admin/CartSkuDetails';
import CartChargesDetails from '@amitkk/ecom/admin/CartChargesDetails';
import { OrderProps } from '@amitkk/ecom/types';
import UserRow from '@amitkk/basic/static/UserRow';
import { UserRowProps } from '@amitkk/basic/types/user';
import { ActionCell } from '@amitkk/components/basic/ActionCell';
import OrderSkuDetails from './OrderSkuDetails';

type Props = {
  row: OrderProps;
};

export function OrderTableRow({ row }: Props) {
  return (
    <>
      <TableRow>
        <TableCell><UserRow row={row.user_id as unknown as UserRowProps}/></TableCell>
        <TableCell><OrderSkuDetails skus={row.orderSkus}/></TableCell>
        <TableCell>
          <CartChargesDetails charges={row.orderCharges}/>
          Total : {row.total}<br/>
          Paid : {row.paid}
        </TableCell>
        <ActionCell row={row} show_status ={false} usePopover/>
      </TableRow>
    </>
  );
}