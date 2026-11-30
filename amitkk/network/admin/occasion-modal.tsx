import * as React from 'react';
import CustomModal from '@amitkk/basic/static/CustomModal';
import { useFormHandler, useSetForm } from 'hooks/useFormHandler';
import { apiRequest, clo, extractMediaId, hitToastr, TableDataFormProps } from '@amitkk/basic/utils/my-utils/admin-utils';
import { TextField } from '@amitkk/components/basic/TextField';
import StickyFormFooter from '@amitkk/components/ui/StickyFormFooter';
import { SingleOccasionProps } from '@amitkk/network/types';
import { Textarea } from '@amitkk/components/basic/textarea';
import StatusSelect from '@amitkk/components/admin/status-input';
import MediaImage from '@amitkk/components/admin/table-image';
import ImageUpload from '@amitkk/components/admin/file-input';
import { MediaProps } from '@amitkk/basic/types/media';
import { useState } from 'react';
import StatusDisplay from '@amitkk/components/admin/status-display-input';
import OpenSelect from '@amitkk/components/basic/OpenSelect';

type DataFormProps = TableDataFormProps & {
  handleUpdate: () => Promise<void>;
};

export default function DataModal({ open, handleClose, selectedDataId, handleUpdate }: DataFormProps) {
  const initialFormData: SingleOccasionProps = {
    _id: '',
    name: '',
    slug: '',
    content: '',
    defaultRecurring: true,
    media_id: '',
    status: true,
    displayOrder: null,
    createdAt: new Date(),
    updatedAt: new Date(),
  };
  const [formData, setFormData] = React.useState<SingleOccasionProps>(initialFormData);

  const handleCloseModal = () => {
    setFormData(initialFormData);
    handleClose();
  };
  
  const handleChange = useFormHandler(setFormData);
  const [image, setImage] = useState<File | null>(null);
  const setValue = useSetForm(setFormData);

  React.useEffect(() => {
    if (open && selectedDataId) {
      const fetchData = async () => {
        try {
          const res = await apiRequest("POST", `payment/network`, {
            function: "get_single_occasion",
            id: selectedDataId
          });
  
          setFormData({
            _id: res?.data?._id || "",
            name: res?.data?.name || "",
            slug: res?.data?.slug || "",
            content: res?.data?.content ?? "",
            defaultRecurring: res?.data?.defaultRecurring,
            media_id: res?.data?.media_id || null,
            status: res?.data?.status || true,
            displayOrder: res?.data?.displayOrder || null,
            createdAt: res?.data?.createdAt || new Date(),
            updatedAt: new Date(),
          });
        } catch (error) { clo( error ); }
      };
      fetchData();
    }
  }, [open, selectedDataId]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const updatedData: SingleOccasionProps = {...formData, updatedAt: new Date(), _id: selectedDataId as string};

    try {
      const formDataToSend = new FormData();
      formDataToSend.append("function", "create_update_occasion");
      formDataToSend.append("_id", selectedDataId as string);
      formDataToSend.append("name", formData.name);
      formDataToSend.append("slug", formData.slug ?? "");
      formDataToSend.append("content", formData.content ?? "");
      formDataToSend.append("status", String(formData.status));
      formDataToSend.append("displayOrder", String(formData.displayOrder));
      formDataToSend.append("defaultRecurring", String(formData.defaultRecurring));

      const mediaId = extractMediaId(formData.media_id);
      if (mediaId) { formDataToSend.append("media_id", mediaId); }
      if (image) { formDataToSend.append("image", image); }

      const res = await apiRequest("POST", `payment/network`, formDataToSend);

      if( res?.data ){
        setFormData(initialFormData);
        await handleUpdate();
        hitToastr('success', res?.message);
      }
    } catch (error) { clo( error ); }
  };

  const title = !selectedDataId ? 'Add Occasion' : 'Update Occasion';

  return (
    <CustomModal open={open} handleClose={handleCloseModal} title={title}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <TextField label="Name" value={formData.name} name="name" onChange={handleChange} required/>
        <TextField label="slug" value={formData.slug} name="slug" onChange={handleChange} required/>
        <OpenSelect label="Default Recurring" name="defaultRecurring" value={formData.defaultRecurring} onChange={(value) => setFormData((prev) => ({...prev, defaultRecurring: value}))} options={[ { label: "Yes", value: true }, { label: "No", value: false } ]}/>
        <StatusDisplay statusValue={formData.status} displayOrderValue={formData.displayOrder} onStatusChange={(value) => setFormData((prev) => ({...prev, status: value}))} onDisplayOrderChange={(value) => setFormData((prev) => ({...prev, displayOrder: value}))}/>
        <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
          <MediaImage media={formData.media_id as MediaProps} style={{ marginRight: "10px", width: "120px", height: "70px" }}/>
          <ImageUpload name="image" label="Upload Image" required={!selectedDataId} onChange={(name, file) => { setImage(file); }}/>
        </div>
        <Textarea label="content" name="content" value={formData.content} onChange={handleChange} rows={3} required/>
        <StickyFormFooter title={title}/>
      </form>
    </CustomModal>
  );
}
