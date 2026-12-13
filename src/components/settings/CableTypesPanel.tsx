import { useState, type FormEvent } from 'react';
import { useProject } from '../../state/ProjectContext';
import { VerticalTabs } from '../common/AppTabs';
import { Button } from '../ui/button';
import { Input } from '../ui/input';

export function CableTypesPanel() {
  const { project, addCableType, renameCableType, deleteCableType } = useProject();
  const [selectedCategory, setSelectedCategory] = useState('');
  const [name, setName] = useState('');
  const categoryId = project.settings.categories.some((item) => item.id === selectedCategory)
    ? selectedCategory
    : (project.settings.categories[0]?.id ?? '');
  function add(event: FormEvent) {
    event.preventDefault();
    if (!name.trim() || !categoryId) return;
    addCableType(categoryId, name);
    setName('');
  }
  return (
    <section className="settings-section settings-tab-panel" aria-label="Cable type catalog">
      <h2>Cable Types</h2>
      <div className="settings-cable-types-layout">
        <VerticalTabs
          ariaLabel="Cable type categories"
          tabs={project.settings.categories.map((item) => ({ id: item.id, label: item.name }))}
          activeTab={categoryId}
          onTabChange={setSelectedCategory}
        />
        <div className="settings-cable-types-content">
          {project.settings.cableTypes
            .filter((item) => item.categoryId === categoryId)
            .map((item) => (
              <div className="inline-form" key={item.id}>
                <Input
                  key={`${item.id}-${item.name}`}
                  aria-label={`${item.name} cable type name`}
                  defaultValue={item.name}
                  disabled={item.isGeneral || project.project.mode === 'production'}
                  onBlur={(event) => {
                    if (event.target.value.trim() !== item.name) renameCableType(item.id, event.target.value);
                    event.currentTarget.value = item.name;
                  }}
                />
                {item.isGeneral ? (
                  <span>Unspecified specification</span>
                ) : (
                  <Button
                    disabled={project.project.mode === 'production'}
                    variant="outline"
                    onClick={() => deleteCableType(item.id)}
                  >
                    Delete
                  </Button>
                )}
              </div>
            ))}
          <form className="inline-form" onSubmit={add}>
            <Input
              aria-label="New cable type name"
              placeholder="New cable type"
              value={name}
              onChange={(event) => setName(event.target.value)}
            />
            <Button type="submit" disabled={!categoryId || !name.trim()}>
              Add Cable Type
            </Button>
          </form>
        </div>
      </div>
    </section>
  );
}
