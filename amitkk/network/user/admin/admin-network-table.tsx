import { TableCell, TableRow } from '@amitkk/components/basic/table';
import UserRow from '@amitkk/basic/static/UserRow';
import { UserRowProps } from '@amitkk/basic/types/user';
import { ActionCell } from '@amitkk/components/basic/ActionCell';
import { SingleNetworkProps } from '@amitkk/network/types';
import { NetworkOccasionsList } from '@amitkk/network/static/NetworkOccasionsList';

type Props = {
  row: SingleNetworkProps;
  onEdit: (row: SingleNetworkProps) => void;
};

export function AdminDataTable({ row, onEdit }: Props) {
  return (
    <>
      <TableRow>
        <TableCell><UserRow row={row as unknown as UserRowProps}/></TableCell>
        <TableCell><NetworkOccasionsList occasions={row.occasions ?? []} /></TableCell>
        <ActionCell row={row} modelName="Network" show_status={false} onEdit={onEdit}/>
      </TableRow>
    </>
  );
}
