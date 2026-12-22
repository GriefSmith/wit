import { PageSearch } from "./PageSearch";
import { PagesRootBar } from "./PagesRootBar";
import { SidebarTree } from "./SidebarTree";
import type { PageMeta } from "../types";

type Props = {
  pages: PageMeta[];
  selectedId: string | null;
  unsavedPageId: string | null;
  changeDisabled: boolean;
  onPagesRootChanged: () => void | Promise<void>;
  onSelect: (id: string) => void;
  onOpen: (id: string) => void;
  onStructureChange: () => void | Promise<void>;
  onPageCreated: (id: string) => void;
  onPageRenamed: (previousId: string, nextId: string) => void;
  onPageDeleted: (deletedId: string) => void;
};

export function ColumnTree({
  pages,
  selectedId,
  unsavedPageId,
  changeDisabled,
  onPagesRootChanged,
  onSelect,
  onOpen,
  onStructureChange,
  onPageCreated,
  onPageRenamed,
  onPageDeleted,
}: Props) {
  return (
    <div className="wit-column-tree">
      <PagesRootBar
        changeDisabled={changeDisabled}
        onChanged={onPagesRootChanged}
      />
      <SidebarTree
        pages={pages}
        selectedId={selectedId}
        onSelect={onSelect}
        onOpen={onOpen}
        onStructureChange={onStructureChange}
        onPageCreated={onPageCreated}
        onPageRenamed={onPageRenamed}
        onPageDeleted={onPageDeleted}
        unsavedPageId={unsavedPageId}
      />
      <PageSearch pages={pages} onSelect={onSelect} />
    </div>
  );
}
