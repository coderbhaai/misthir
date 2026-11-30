import { TableCell, TableRow } from '@amitkk/components/basic/table';
import { ActionCell } from '@amitkk/components/basic/ActionCell';
import { SingleNetworkProps } from '../types';
import UserRow from '@amitkk/basic/static/UserRow';
import { UserRowProps } from '@amitkk/basic/types/user';
import { NetworkOccasionsList } from '../static/NetworkOccasionsList';
import { NetworkUsersList } from '../static/NetworkUsersList';

type Props = {
  row: SingleNetworkProps;
};

export function AdminDataTable({ row }: Props) {
  return (
    <>
      <TableRow>
        <TableCell><NetworkUsersList users={row.users}/></TableCell>
        <TableCell><UserRow row={row as unknown as UserRowProps}/></TableCell>
        <TableCell><NetworkOccasionsList occasions={row.occasions ?? []} /></TableCell>
        <ActionCell row={row} modelName="Network" show_status={false}/>
      </TableRow>
    </>
  );
}
