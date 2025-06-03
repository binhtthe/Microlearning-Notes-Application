using System;
using System.Collections.Generic;
using System.Linq;
using System.Text;
using System.Threading.Tasks;

namespace Common.Models
{
    public class ArchiveNoteRequest
    {
        public string NoteId { get; set; }
        public bool Archive { get; set; }
    }
}