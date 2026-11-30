import * as React from 'react';
import CustomModal from '@amitkk/basic/static/CustomModal';
import { useFormHandler } from 'hooks/useFormHandler';
import { apiRequest, clo, hitToastr, TableDataFormProps } from '@amitkk/basic/utils/my-utils/admin-utils';
import { TextField } from '@amitkk/components/basic/TextField';
import StickyFormFooter from '@amitkk/components/ui/StickyFormFooter';
import { SingleNetworkProps } from '@amitkk/network/types';

type OccasionOption = {
  _id: string;
  name: string;
};

type NetworkOccasionRow = {
  _id?: string;
  occasion_id: string;
  date: string;
  content: string;
};

type DataFormProps = TableDataFormProps & {
  handleUpdate: () => Promise<void>;
};

const emptyOccasionRow = (): NetworkOccasionRow => ({
  occasion_id: '',
  date: '',
  content: '',
});

const formatDateInput = (value?: string | Date): string => {
  if (!value) return '';
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? '' : d.toISOString().split('T')[0];
};

export default function DataModal({ open, handleClose, selectedDataId, handleUpdate }: DataFormProps) {
  const initialFormData: SingleNetworkProps = {
    _id: '',
    user_id: '',
    name: '',
    email: '',
    phone: '',
    status: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  const [formData, setFormData] = React.useState<SingleNetworkProps>(initialFormData);
  const [occasionOptions, setOccasionOptions] = React.useState<OccasionOption[]>([]);
  const [occasions, setOccasions] = React.useState<NetworkOccasionRow[]>([]);

  const handleCloseModal = () => {
    setFormData(initialFormData);
    setOccasions([]);
    handleClose();
  };

  const handleChange = useFormHandler(setFormData);

  React.useEffect(() => {
    if (!open) return;

    const fetchOccasionOptions = async () => {
      try {
        const res = await apiRequest('POST', 'payment/network', {
          function: 'get_all_occasions',
        });
        setOccasionOptions(res?.data || []);
      } catch (error) { clo(error); }
    };

    fetchOccasionOptions();
  }, [open]);

  React.useEffect(() => {
    if (!open) return;

    if (!selectedDataId) {
      setFormData(initialFormData);
      setOccasions([emptyOccasionRow()]);
      return;
    }

    const fetchData = async () => {
      try {
        const res = await apiRequest('POST', 'payment/network', {
          function: 'get_single_network',
          id: selectedDataId,
        });

        setFormData({
          _id: res?.data?._id || '',
          user_id: res?.data?.user_id?._id || '',
          name: res?.data?.name || '',
          email: res?.data?.email || '',
          phone: res?.data?.phone || '',
          status: res?.data?.status ?? true,
          createdAt: res?.data?.createdAt || new Date(),
          updatedAt: new Date(),
        });

        const existingOccasions: NetworkOccasionRow[] = (res?.data?.occasions || []).map((item: any) => ({
          _id: item._id || '',
          occasion_id: typeof item.occasion_id === 'object' ? item.occasion_id?._id || '' : item.occasion_id || '',
          date: formatDateInput(item.date),
          content: item.content || '',
        }));

        setOccasions(existingOccasions.length > 0 ? existingOccasions : [emptyOccasionRow()]);
      } catch (error) {
        clo(error);
      }
    };

    fetchData();
  }, [open, selectedDataId]);
  
  const handleAddOccasion = () => { setOccasions((prev) => [...prev, emptyOccasionRow()]); };
  const handleRemoveOccasion = (index: number) => { setOccasions((prev) => prev.filter((_, idx) => idx !== index)); };
  const handleOccasionChange = (index: number, field: keyof NetworkOccasionRow, value: string) => {
    setOccasions((prev) => prev.map((row, idx) => (idx === index ? { ...row, [field]: value } : row)) );
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      const validOccasions = occasions
        .filter((o) => o.occasion_id && o.date)
        .map((o) => ({
          ...(o._id ? { _id: o._id } : {}),
          occasion_id: o.occasion_id,
          date: o.date,
          content: o.content?.trim() || '',
        }));

      const formDataToSend = new FormData();
      formDataToSend.append('function', 'create_update_network');
      if (selectedDataId) { formDataToSend.append('_id', selectedDataId as string); }
      formDataToSend.append('name', formData.name);
      formDataToSend.append('email', formData.email ?? '');
      formDataToSend.append('phone', formData.phone);
      formDataToSend.append('status', String(formData.status));
      formDataToSend.append('occasions', JSON.stringify(validOccasions));

      const res = await apiRequest('POST', 'payment/network', formDataToSend);

      if (res?.data) {
        handleCloseModal();
        await handleUpdate();
        hitToastr('success', res?.message);
      }
    } catch (error) { clo(error); }
  };

  const title = !selectedDataId ? 'Add Network' : 'Update Network';

  return (
    <CustomModal open={open} handleClose={handleCloseModal} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField label="Name" value={formData.name} name="name" onChange={handleChange} required />
        <TextField label="Email" value={formData.email} name="email" onChange={handleChange} required />
        <TextField label="Phone" value={formData.phone} name="phone" onChange={handleChange} required />
        
        <div className="space-y-3 rounded-lg border border-slate-200 p-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold text-slate-800">Occasions</span>
            <button type="button" onClick={handleAddOccasion} className="rounded-md bg-slate-900 px-2.5 py-1 text-xs font-medium text-white hover:bg-slate-800">+ Add Occasion</button>
          </div>

          {occasions.length === 0 && ( <p className="text-xs text-slate-500">No occasions added yet. Click "+ Add Occasion" to add one.</p> )}

          {occasions.map((item, index) => (
            <div key={item._id || `occasion-${index}`} className="space-y-2 rounded-md border border-slate-200 bg-slate-50/60 p-3">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-slate-500">Occasion #{index + 1}</span>
                <button type="button" onClick={() => handleRemoveOccasion(index)} className="text-xs font-medium text-rose-600 hover:text-rose-700">Remove</button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Occasion</label>
                  <select value={item.occasion_id} onChange={(e) => handleOccasionChange(index, 'occasion_id', e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none" required={Boolean(item.date || item.content)}>
                    <option value="">Select Occasion</option>
                    {occasionOptions.map((opt) => ( <option key={opt._id} value={opt._id}>{opt.name}</option> ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-700">Date</label>
                  <input type="date" value={item.date} onChange={(e) => handleOccasionChange(index, 'date', e.target.value)} className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm focus:border-slate-500 focus:outline-none" required={Boolean(item.occasion_id)} />
                </div>
              </div>

              <TextField label="Notes / Gift Preferences" value={item.content} name={`occasion_content_${index}`} onChange={(e: React.ChangeEvent<HTMLInputElement>) => handleOccasionChange(index, 'content', e.target.value) }/>
            </div>
          ))}
        </div>

        <StickyFormFooter title={title} />
      </form>
    </CustomModal>
  );
}