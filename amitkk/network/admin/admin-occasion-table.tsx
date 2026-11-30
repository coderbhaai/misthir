import { TableCell, TableRow } from '@amitkk/components/basic/table';
import { ActionCell } from '@amitkk/components/basic/ActionCell';
import { SingleOccasionProps } from '../types';
import MediaImage from '@amitkk/components/admin/table-image';
import { MediaProps } from '@amitkk/basic/types/media';
import { BooleanBadge } from '@amitkk/components/basic/BooleanBadge';

type Props = {
  row: SingleOccasionProps;
  onEdit: (row: SingleOccasionProps) => void;
};

export function AdminDataTable({ row, onEdit }: Props) {
  return (
    <>
      <TableRow>
        <TableCell>{row.name}<br/>{row.slug}</TableCell>
        <TableCell><BooleanBadge value={row.defaultRecurring} /></TableCell>
        <TableCell><MediaImage media={row.media_id as MediaProps}/></TableCell>
        <TableCell>{row.content}</TableCell>
        <ActionCell row={row} modelName="Occasion" onEdit={onEdit}/>
      </TableRow>
    </>
  );
}